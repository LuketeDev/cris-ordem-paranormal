import { z } from 'zod'

import catalogJson from './enhancement-catalog.json'
import type { AgentInventoryItem } from '../domain/agent-content.types'

export const ENHANCEMENT_ITEM_KINDS = ['weapon', 'protection', 'ammunition', 'general'] as const
const propertyValue: z.ZodType<unknown> = z.lazy(() => z.union([
  z.string(), z.number(), z.boolean(), z.null(), z.array(propertyValue), z.record(z.string(), propertyValue),
]))
export const EnhancementCatalogEntrySchema = z.object({
  id: z.string().trim().min(1), name: z.string().trim().min(1),
  type: z.enum(['improvement', 'curse']), description: z.string(),
  compatibleWith: z.array(z.enum(ENHANCEMENT_ITEM_KINDS)).min(1),
  properties: z.record(z.string(), propertyValue), sourcePage: z.number().int().positive().optional(),
  pending: z.array(z.string()),
}).strict()
export type EnhancementCatalogEntry = z.infer<typeof EnhancementCatalogEntrySchema>

const parsed = z.array(EnhancementCatalogEntrySchema).safeParse(catalogJson)
if (!parsed.success) throw new Error(`Catálogo de melhorias inválido: ${parsed.error.message}`)
if (new Set(parsed.data.map(({ id }) => id)).size !== parsed.data.length) {
  throw new Error('Catálogo de melhorias contém IDs duplicados.')
}
export const ENHANCEMENT_CATALOG: readonly EnhancementCatalogEntry[] = Object.freeze(parsed.data)
export const getEnhancement = (id: string) => ENHANCEMENT_CATALOG.find((entry) => entry.id === id)

export function getCompatibleEnhancements(item: AgentInventoryItem): EnhancementCatalogEntry[] {
  return ENHANCEMENT_CATALOG.filter((entry) => {
    if (!entry.compatibleWith.includes(item.kind as (typeof ENHANCEMENT_ITEM_KINDS)[number])) return false
    const weaponSubtype = entry.properties.weaponSubtype
    if (item.kind === 'weapon' && typeof weaponSubtype === 'string' && weaponSubtype !== item.weaponType) return false
    return true
  })
}
