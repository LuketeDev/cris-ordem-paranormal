import type {
  AgentAbility,
  AgentCombatAction,
  AgentInventoryItem,
  AgentRitual,
  InventoryDetails,
} from './agent-content.types'

export const ATTRIBUTE_IDS = [
  'agility',
  'strength',
  'intellect',
  'presence',
  'vigor',
] as const

export type AttributeId = (typeof ATTRIBUTE_IDS)[number]
export type AgentAttributes = Record<AttributeId, number>

export const SKILL_IDS = [
  'acrobacia',
  'adestramento',
  'artes',
  'atletismo',
  'atualidades',
  'ciencias',
  'crime',
  'diplomacia',
  'enganacao',
  'fortitude',
  'furtividade',
  'iniciativa',
  'intimidacao',
  'intuicao',
  'investigacao',
  'luta',
  'medicina',
  'ocultismo',
  'percepcao',
  'pilotagem',
  'pontaria',
  'profissao',
  'reflexos',
  'religiao',
  'sobrevivencia',
  'tatica',
  'tecnologia',
  'vontade',
] as const

export type SkillId = (typeof SKILL_IDS)[number]
export type SkillTraining = 'untrained' | 'trained' | 'veteran' | 'expert'

export interface SkillDefinition {
  name: string
  attribute: AttributeId
}

// Names and base attributes follow the v1.3 skills table (book page 42).
export const SKILL_DEFINITIONS: Record<SkillId, SkillDefinition> = {
  acrobacia: { name: 'Acrobacia', attribute: 'agility' },
  adestramento: { name: 'Adestramento', attribute: 'presence' },
  artes: { name: 'Artes', attribute: 'presence' },
  atletismo: { name: 'Atletismo', attribute: 'strength' },
  atualidades: { name: 'Atualidades', attribute: 'intellect' },
  ciencias: { name: 'Ciências', attribute: 'intellect' },
  crime: { name: 'Crime', attribute: 'agility' },
  diplomacia: { name: 'Diplomacia', attribute: 'presence' },
  enganacao: { name: 'Enganação', attribute: 'presence' },
  fortitude: { name: 'Fortitude', attribute: 'vigor' },
  furtividade: { name: 'Furtividade', attribute: 'agility' },
  iniciativa: { name: 'Iniciativa', attribute: 'agility' },
  intimidacao: { name: 'Intimidação', attribute: 'presence' },
  intuicao: { name: 'Intuição', attribute: 'presence' },
  investigacao: { name: 'Investigação', attribute: 'intellect' },
  luta: { name: 'Luta', attribute: 'strength' },
  medicina: { name: 'Medicina', attribute: 'intellect' },
  ocultismo: { name: 'Ocultismo', attribute: 'intellect' },
  percepcao: { name: 'Percepção', attribute: 'presence' },
  pilotagem: { name: 'Pilotagem', attribute: 'agility' },
  pontaria: { name: 'Pontaria', attribute: 'agility' },
  profissao: { name: 'Profissão', attribute: 'intellect' },
  reflexos: { name: 'Reflexos', attribute: 'agility' },
  religiao: { name: 'Religião', attribute: 'presence' },
  sobrevivencia: { name: 'Sobrevivência', attribute: 'intellect' },
  tatica: { name: 'Tática', attribute: 'intellect' },
  tecnologia: { name: 'Tecnologia', attribute: 'intellect' },
  vontade: { name: 'Vontade', attribute: 'presence' },
}

export interface AgentSkill {
  id: SkillId
  training: SkillTraining
  otherBonus: number
}

export const SKILL_TRAINING_BONUS: Record<SkillTraining, number> = {
  untrained: 0,
  trained: 5,
  veteran: 10,
  expert: 15,
}

export type AgentClass = 'combatant' | 'specialist' | 'occultist'

export interface AgentResources {
  current: number
  maximum: number
}

export interface AgentCombat {
  defense: number
  defenseBonus: number
  resistances: Record<string, number>
  proficiencies: string[]
  protection: number
  block: number
  dodge: number
  counterattack: number
  defensePenalty?: number
}

export interface AgentPermissions {
  private: boolean
  canDMEdit: boolean
  canAnyoneEdit: boolean
}

export interface AgentDescriptionSections {
  notes: string
  appearance: string
  personality: string
  history: string
  objective: string
}

export interface Agent {
  id: string
  name: string
  playerName: string
  createdAt: string
  ownerId: string
  portraitPath?: string | null
  portraitCleanupPath?: string | null
  origin: string
  characterClass: AgentClass
  nex: number
  attributes: AgentAttributes
  skills: AgentSkill[]
  resources: {
    hitPoints: AgentResources
    effortPoints: AgentResources
    sanity: AgentResources
  }
  combat: AgentCombat
  abilities: AgentAbility[]
  rituals: AgentRitual[]
  inventory: AgentInventoryItem[]
  attacks: AgentCombatAction[]
  inventoryDetails?: InventoryDetails
  ritualDifficultyModifier?: number
  description: string
  descriptionSections?: AgentDescriptionSections
  permissions: AgentPermissions
  documentVersion: number
}

export type AgentFunctionalData = Pick<Agent,
  | 'name'
  | 'playerName'
  | 'origin'
  | 'characterClass'
  | 'nex'
  | 'attributes'
  | 'skills'
  | 'resources'
  | 'combat'
  | 'abilities'
  | 'rituals'
  | 'inventory'
  | 'attacks'
  | 'inventoryDetails'
  | 'ritualDifficultyModifier'
  | 'description'
  | 'descriptionSections'
>

export type AgentEditableField =
  | 'name'
  | 'playerName'
  | 'portraitPath'
  | 'portraitCleanupPath'
  | 'origin'
  | 'characterClass'
  | 'nex'
  | 'attributes'
  | 'skills'
  | 'resources'
  | 'combat'
  | 'abilities'
  | 'rituals'
  | 'inventory'
  | 'attacks'
  | 'inventoryDetails'
  | 'ritualDifficultyModifier'
  | 'descriptionSections'

export type AgentChanges = Partial<Pick<Agent, AgentEditableField | 'permissions'>>

export interface AgentCreationInput {
  name: string
  playerName: string
  ownerId: string
  origin: string
  characterClass: AgentClass
  attributes?: AgentAttributes
  description?: string
}
