import { describe, expect, it } from 'vitest'
import { createAgent } from '../domain/agent.factory'
import { AgentDocumentError } from './agent.repository.errors'
import {
  deserializeAgentV2,
  serializeAgentSkillSets,
  serializeAgentV2Parent,
  SKILL_SET_DEFINITIONS,
  SKILL_SET_IDS,
} from './agent.skill-sets'

function fixture() {
  return createAgent({
    name: 'Agente de teste', playerName: 'Jogadora', ownerId: 'owner-1',
    origin: 'academico', characterClass: 'specialist',
  })
}

describe('persistência de perícias v2', () => {
  it('particiona as 28 perícias reais em quatro grupos de sete IDs únicos', () => {
    const ids = SKILL_SET_IDS.flatMap((groupId) => [...SKILL_SET_DEFINITIONS[groupId]])
    expect(SKILL_SET_IDS).toEqual(['core', 'knowledge', 'field', 'social'])
    expect(SKILL_SET_IDS.map((groupId) => SKILL_SET_DEFINITIONS[groupId])).toEqual([
      ['acrobacia', 'adestramento', 'artes', 'atletismo', 'atualidades', 'ciencias', 'crime'],
      ['diplomacia', 'enganacao', 'fortitude', 'furtividade', 'iniciativa', 'intimidacao', 'intuicao'],
      ['investigacao', 'luta', 'medicina', 'ocultismo', 'percepcao', 'pilotagem', 'pontaria'],
      ['profissao', 'reflexos', 'religiao', 'sobrevivencia', 'tatica', 'tecnologia', 'vontade'],
    ])
    expect(ids).toHaveLength(28)
    expect(new Set(ids).size).toBe(28)
  })

  it('serializa e reconstrói o agente sem alterar training ou otherBonus', () => {
    const agent = fixture()
    const adjusted = {
      ...agent,
      skills: agent.skills.map((skill, index) => ({
        ...skill,
        training: index === 0 ? 'veteran' as const : skill.training,
        otherBonus: index - 4,
      })),
    }
    const groups = serializeAgentSkillSets(adjusted)
    const parent = serializeAgentV2Parent(adjusted)

    expect(Object.keys(parent)).not.toContain('skills')
    expect(parent.skillSchemaVersion).toBe(2)
    expect(Object.keys(groups)).toEqual(SKILL_SET_IDS)
    expect(Object.values(groups).map((group) => Object.keys(group.skills).length)).toEqual([7, 7, 7, 7])
    expect(deserializeAgentV2(adjusted.id, parent, groups)).toEqual(adjusted)
  })

  it('rejeita grupo ausente, incompleto, extra ou ligado a outro proprietário', () => {
    const agent = fixture()
    const parent = serializeAgentV2Parent(agent)
    const groups = serializeAgentSkillSets(agent)
    const { core: _core, ...missingGroup } = groups
    expect(() => deserializeAgentV2(agent.id, parent, missingGroup)).toThrow(AgentDocumentError)

    const missingSkill = structuredClone(groups)
    delete (missingSkill.core.skills as Record<string, unknown>).acrobacia
    expect(() => deserializeAgentV2(agent.id, parent, missingSkill)).toThrow(/exatamente as perícias previstas/)

    const extraSkill = structuredClone(groups)
    ;(extraSkill.core.skills as Record<string, unknown>).inventada = { training: 'trained', otherBonus: 0 }
    expect(() => deserializeAgentV2(agent.id, parent, extraSkill)).toThrow(/exatamente as perícias previstas/)

    const foreign = structuredClone(groups)
    foreign.core.ownerId = 'other-owner'
    expect(() => deserializeAgentV2(agent.id, parent, foreign)).toThrow(/Identidade inválida/)
  })

  it('rejeita campos extras e entradas de perícia inválidas', () => {
    const agent = fixture()
    const parent = serializeAgentV2Parent(agent)
    const groups = serializeAgentSkillSets(agent)
    const extra = structuredClone(groups)
    ;(extra.core.skills.acrobacia as unknown as Record<string, unknown>).hidden = true
    expect(() => deserializeAgentV2(agent.id, parent, extra)).toThrow(/Campos inválidos/)

    const invalid = structuredClone(groups)
    ;(invalid.core.skills.acrobacia as unknown as { training: string }).training = 'master'
    expect(() => deserializeAgentV2(agent.id, parent, invalid)).toThrow(AgentDocumentError)
  })
})
