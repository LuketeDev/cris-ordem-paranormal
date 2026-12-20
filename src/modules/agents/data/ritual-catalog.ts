import type { AgentRitual, RitualElement } from '../domain/agent-content.types'

/** Modelo de cadastro manual. Adicione novas entradas seguindo esta estrutura. */
export type RitualCatalogEntry = Omit<AgentRitual, 'id' | 'imageUrl'> & {
  catalogId: string
  sourcePage?: number
}

export const ritualCatalog: readonly RitualCatalogEntry[] = Object.freeze([
  {
    catalogId: 'ritual-exemplo',
    name: 'Ritual de exemplo',
    element: 'knowledge' as RitualElement,
    circle: '1',
    execution: 'standard',
    range: 'short',
    area: '—',
    target: '1 ser',
    duration: 'Cena',
    effect: 'Substitua pelo efeito mecânico do ritual.',
    resistance: 'Descreva a resistência, se houver.',
    dice: 'Expressão de dados base',
    diceDisciple: 'Expressão de dados Discente',
    diceTrue: 'Expressão de dados Verdadeiro',
    description: 'Entrada de exemplo para servir de modelo. Substitua todos os campos pelos dados conferidos na fonte.',
  },
])

export function getRitualCatalog(): readonly RitualCatalogEntry[] {
  return ritualCatalog
}
