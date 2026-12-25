import { z } from 'zod'

import { AGENT_ORIGINS } from '../data/origins'
import { ATTRIBUTE_IDS, SKILL_IDS, type AgentAttributes } from './agent.types'
import {
  AgentAbilitySchema,
  AgentCombatActionSchema,
  AgentInventoryItemSchema,
  AgentRitualSchema,
  InventoryDetailsSchema,
  inventoryCombatLinksAreValid,
  occurrenceIdsAreUnique,
} from './agent-content.schema'
import {
  ATTRIBUTE_VALUE_MAX,
  ATTRIBUTE_VALUE_MIN,
  getCreationAttributePointsAvailable,
  MAX_CREATION_ATTRIBUTE_VALUE,
} from './agent.defaults'

const attributeSchema = z.number().int().min(ATTRIBUTE_VALUE_MIN).max(ATTRIBUTE_VALUE_MAX)
const agentOriginSchema = z.enum(AGENT_ORIGINS.map((origin) => origin.id) as [string, ...string[]])

export const AgentAttributesSchema = z.object({
  agility: attributeSchema,
  strength: attributeSchema,
  intellect: attributeSchema,
  presence: attributeSchema,
  vigor: attributeSchema,
}).strict() satisfies z.ZodType<AgentAttributes>

export const AgentSkillSchema = z.object({
  id: z.enum(SKILL_IDS),
  training: z.enum(['untrained', 'trained', 'veteran', 'expert']),
  otherBonus: z.number().int().default(0),
}).strict()

const resourceSchema = z.object({
  current: z.number().int().min(0),
  maximum: z.number().int().min(0),
}).refine((resource) => resource.current <= resource.maximum, {
  message: 'O valor atual não pode exceder o máximo.',
  path: ['current'],
}).strict()

const permissionsSchema = z.object({
  private: z.boolean(),
  canDMEdit: z.boolean(),
  canAnyoneEdit: z.boolean(),
}).strict()

export const AgentDescriptionSectionsSchema = z.object({
  notes: z.string(),
  appearance: z.string(),
  personality: z.string(),
  history: z.string(),
  objective: z.string(),
}).strict()

const combatSchema = z.object({
  defense: z.number().int(),
  defenseBonus: z.number().int(),
  resistances: z.record(z.string(), z.number()),
  proficiencies: z.array(z.string()),
  protection: z.number().int(),
  block: z.number().int(),
  dodge: z.number().int(),
  counterattack: z.number().int(),
  defensePenalty: z.number().int().min(0).optional(),
}).strict()

const AgentBaseSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  playerName: z.string().trim().min(1),
  createdAt: z.iso.datetime(),
  ownerId: z.string().trim().min(1),
  portraitPath: z.string().max(512).nullable().optional(),
  portraitCleanupPath: z.string().max(512).nullable().optional(),
  origin: z.string().trim().min(1),
  characterClass: z.enum(['combatant', 'specialist', 'occultist']),
  nex: z.number().int().min(5).max(99),
  attributes: AgentAttributesSchema,
  skills: z.array(AgentSkillSchema).length(SKILL_IDS.length).refine(
    (skills) => new Set(skills.map((skill) => skill.id)).size === SKILL_IDS.length,
    'Cada perícia deve aparecer exatamente uma vez.',
  ),
  resources: z.object({
    hitPoints: resourceSchema,
    effortPoints: resourceSchema,
    sanity: resourceSchema,
  }).strict(),
  combat: combatSchema,
  abilities: z.array(AgentAbilitySchema),
  rituals: z.array(AgentRitualSchema),
  inventory: z.array(AgentInventoryItemSchema),
  attacks: z.array(AgentCombatActionSchema),
  inventoryDetails: InventoryDetailsSchema.optional(),
  ritualDifficultyModifier: z.number().int().optional(),
  description: z.string(),
  descriptionSections: AgentDescriptionSectionsSchema.optional(),
  permissions: permissionsSchema,
  documentVersion: z.number().int().min(1),
}).strict()

export const AgentSchema = AgentBaseSchema.superRefine((agent, context) => {
  const prefix = `portraits/${agent.ownerId}/${agent.id}/portrait-`
  const validPortraitPath = (path: string | null | undefined) =>
    path == null || (path.startsWith(prefix) && /^portraits\/.+\/.+\/portrait-[A-Za-z0-9_-]+\.(?:webp|jpg)$/.test(path))
  if (!validPortraitPath(agent.portraitPath)) {
    context.addIssue({ code: 'custom', path: ['portraitPath'], message: 'A referência do portrait não corresponde ao agente.' })
  }
  if (!validPortraitPath(agent.portraitCleanupPath)) {
    context.addIssue({ code: 'custom', path: ['portraitCleanupPath'], message: 'A referência de limpeza não corresponde ao agente.' })
  }
  if (agent.portraitPath && agent.portraitPath === agent.portraitCleanupPath) {
    context.addIssue({ code: 'custom', path: ['portraitCleanupPath'], message: 'O portrait atual não pode estar marcado para remoção.' })
  }
  if (!occurrenceIdsAreUnique(agent)) {
    context.addIssue({ code: 'custom', message: 'Cada ocorrência precisa ter um ID único.' })
  }
  if (!inventoryCombatLinksAreValid(agent)) {
    context.addIssue({ code: 'custom', path: ['inventory'], message: 'O vínculo entre arma e ação de combate é inválido.' })
  }
})

function creationAttributeBudgetIsValid(attributes: AgentAttributes): boolean {
  const reducedAttributes = ATTRIBUTE_IDS.filter((id) => attributes[id] === 0).length

  return reducedAttributes <= 1 && getCreationAttributePointsAvailable(attributes) >= 0
}

export const AgentCreationSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do agente.'),
  playerName: z.string().trim().min(1, 'Informe o nome do jogador.'),
  ownerId: z.string().trim().min(1),
  origin: z.string().trim().min(1, 'Selecione uma origem.'),
  characterClass: z.enum(['combatant', 'specialist', 'occultist'], {
    error: 'Selecione uma classe.',
  }),
  attributes: AgentAttributesSchema.extend({
    agility: attributeSchema.max(MAX_CREATION_ATTRIBUTE_VALUE),
    strength: attributeSchema.max(MAX_CREATION_ATTRIBUTE_VALUE),
    intellect: attributeSchema.max(MAX_CREATION_ATTRIBUTE_VALUE),
    presence: attributeSchema.max(MAX_CREATION_ATTRIBUTE_VALUE),
    vigor: attributeSchema.max(MAX_CREATION_ATTRIBUTE_VALUE),
  }).strict().refine(creationAttributeBudgetIsValid, {
    message: 'A distribuição excede os pontos disponíveis na criação.',
  }),
  description: z.string().optional(),
}).strict()

export type AgentCreationData = z.infer<typeof AgentCreationSchema>

export const AgentChangesSchema = AgentBaseSchema.pick({
  name: true,
  playerName: true,
  portraitPath: true,
  portraitCleanupPath: true,
  origin: true,
  characterClass: true,
  nex: true,
  attributes: true,
  skills: true,
  resources: true,
  combat: true,
  abilities: true,
  rituals: true,
  inventory: true,
  attacks: true,
  inventoryDetails: true,
  ritualDifficultyModifier: true,
  descriptionSections: true,
}).extend({ origin: agentOriginSchema, permissions: permissionsSchema.optional() }).partial().strict().refine((changes) => Object.keys(changes).length > 0, {
  message: 'Informe ao menos um campo para salvar.',
})

export type AgentChangesData = z.infer<typeof AgentChangesSchema>
