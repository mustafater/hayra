export const relations = ['son', 'daughter', 'wife', 'husband', 'mother', 'father', 'other'] as const
export type Relative = {
  name: string
  email: string
  address: string
  relation: (typeof relations)[number]
  units?: number
}
export type Allocation = Relative & { units: number; stroops: string }
export function xlm(n: bigint) {
  return String(n / 10000000n) + '.' + String(n % 10000000n).padStart(7, '0')
}
export function stroops(amount: string) {
  if (!/^\d{1,6}(\.\d{1,7})?$/.test(amount)) throw Error('Geçerli bir XLM tutarı girin.')
  const [integer, decimal = ''] = amount.split('.')
  return BigInt(integer + decimal.padEnd(7, '0'))
}
// Fixed shares in twenty-fourths. Only calculate the residue with a surviving son.
export function allocate(family: Relative[], amount: string, expert = false): Allocation[] {
  const count = (role: string) => family.filter((p) => p.relation === role).length
  if (
    !family.length ||
    family.length > 12 ||
    family.some((p) => !relations.includes(p.relation)) ||
    count('mother') > 1 ||
    count('father') > 1 ||
    count('husband') > 1 ||
    count('wife') > 4 ||
    (count('husband') && count('wife'))
  )
    throw Error('Aile bilgilerini kontrol edin.')
  const children = 2 * count('son') + count('daughter')
  if (!expert && (!count('son') || count('other'))) throw Error('Uzman incelemesi gerekli.')
  const spouses = count('wife') || 1
  const balance =
    24 - 4 * (count('mother') + count('father')) - (count('wife') ? 3 : count('husband') ? 6 : 0)
  const weights = {
    mother: 4 * children * spouses,
    father: 4 * children * spouses,
    husband: 6 * children,
    wife: 3 * children,
    son: 2 * balance * spouses,
    daughter: balance * spouses,
    other: 0,
  }
  const units = family.map((p) => (expert ? Number(p.units) : weights[p.relation]))
  if (units.some((n) => !Number.isSafeInteger(n) || n < 1 || n > 1000000))
    throw Error('Aile bilgilerini kontrol edin.')
  const total = BigInt(units.reduce((a, b) => a + b, 0))
  const value = stroops(amount)
  const amounts = units.map((n) => (value * BigInt(n)) / total)
  const remainder = Number(value - amounts.reduce((a, b) => a + b, 0n))
  const order = units
    .map((n, i) => ({ i, r: (value * BigInt(n)) % total }))
    .sort((a, b) => Number(b.r - a.r) || a.i - b.i)
  for (const { i } of order.slice(0, remainder)) amounts[i]++
  if (amounts.some((n) => n <= 0n)) throw Error('Geçerli bir XLM tutarı girin.')
  return family.map((p, i) => ({ ...p, units: units[i], stroops: String(amounts[i]) }))
}
