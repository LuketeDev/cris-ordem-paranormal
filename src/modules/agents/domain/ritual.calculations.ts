export function getNexBonus(nex: number): number {
  if (!Number.isInteger(nex) || nex < 0 || nex > 100) {
    throw new RangeError('NEX deve ser um número inteiro entre 0 e 100.')
  }
  return Math.ceil(nex / 5)
}

export function getAutomaticRitualDifficulty(nex: number, presence: number): number {
  return 10 + getNexBonus(nex) + presence
}

export function getRitualDifficulty(nex: number, presence: number, manualModifier = 0): number {
  return getAutomaticRitualDifficulty(nex, presence) + manualModifier
}
