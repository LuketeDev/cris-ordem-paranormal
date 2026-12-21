import abilityCatalogJson from './ability-catalog.json'
import type { AgentAbilityCategory } from '../domain/agent-content.types'

/** Registro de catálogo com contrato próprio e campos explícitos. */
export interface AbilityCatalogEntry {
  id: string
  catalogId: string
  sourceVersion: '1.3'
  element?: string
  name: string
  category: AgentAbilityCategory
  availableIn: AgentAbilityCategory[]
  recordType: 'class-feature' | 'class-power' | 'track' | 'origin-power' | 'paranormal-power'
  associatedClass?: 'combatant' | 'specialist' | 'occultist'
  description: string
}

export const ABILITY_CATALOG: readonly AbilityCatalogEntry[] = Object.freeze(
  abilityCatalogJson as AbilityCatalogEntry[],
)

export function searchAbilityCatalog(
  category: AgentAbilityCategory,
  query = '',
): AbilityCatalogEntry[] {
  const needle = query.trim().toLocaleLowerCase('pt-BR')
  return ABILITY_CATALOG.filter(
    (entry) =>
      entry.availableIn.includes(category) &&
      (!needle || `${entry.name} ${entry.description}`.toLocaleLowerCase('pt-BR').includes(needle)),
  )
}
