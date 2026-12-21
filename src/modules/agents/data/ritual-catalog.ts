import ritualCatalogJson from './ritual-catalog.json'
import type { AgentRitual } from '../domain/agent-content.types'

/** Estrutura tipada carregada do arquivo JSON editável. */
export type RitualCatalogEntry = Omit<AgentRitual, 'id' | 'imageUrl'> & {
  catalogId: string
  sourcePage?: number
}

export const ritualCatalog: readonly RitualCatalogEntry[] = Object.freeze(
  ritualCatalogJson as RitualCatalogEntry[],
)

export function getRitualCatalog(): readonly RitualCatalogEntry[] {
  return ritualCatalog
}
