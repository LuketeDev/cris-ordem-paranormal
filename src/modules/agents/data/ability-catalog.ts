import type { AgentAbility, AgentAbilityCategory } from '../domain/agent-content.types'

/** Entrada de catálogo com categorias nas quais ela pode ser exibida. */
export type AbilityCatalogEntry = AgentAbility & { availableIn: AgentAbilityCategory[] }

/**
 * Catálogo intencionalmente enxuto: mantenha uma entrada-modelo e cadastre
 * manualmente as demais habilidades, poderes, trilhas e habilidades de origem.
 */
export const ABILITY_CATALOG: readonly AbilityCatalogEntry[] = Object.freeze([
  {
    id: 'exemplo-habilidade',
    catalogId: 'exemplo-habilidade',
    sourceVersion: '1.3',
    name: 'Habilidade de exemplo',
    category: 'combatant',
    availableIn: ['combatant'],
    recordType: 'class-power',
    associatedClass: 'combatant',
    description: 'Substitua pela descrição resumida da habilidade.',
    mechanicalEffect: 'Descreva aqui o efeito mecânico completo.',
    nexMinimum: 5,
    costPE: 1,
    action: 'Padrão',
    duration: 'Instantânea',
    range: 'Pessoal',
    target: 'Você',
    requirements: [],
    variants: [],
  },
])

export function searchAbilityCatalog(category: AgentAbilityCategory, query = ''): AbilityCatalogEntry[] {
  const needle = query.trim().toLocaleLowerCase('pt-BR')
  return ABILITY_CATALOG.filter((entry) => entry.availableIn.includes(category)
    && (!needle || `${entry.name} ${entry.associatedOrigin ?? ''} ${entry.track ?? ''} ${entry.element ?? ''} ${entry.description}`.toLocaleLowerCase('pt-BR').includes(needle)))
}
