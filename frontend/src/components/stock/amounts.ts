import type { StockEntry, Unit } from '../../types'

export function formatNumber(n: number): string {
  return parseFloat(n.toFixed(2)).toString()
}

export type SizeUnit = Unit | 'MILLILITERS'

/** Units that a package can be entered in. Labels on food say "400 g", while the need is in kilos. */
export const SIZE_UNITS: Record<Unit, { unit: SizeUnit; factor: number }[]> = {
  KG: [{ unit: 'GRAMS', factor: 1000 }, { unit: 'KG', factor: 1 }],
  LITERS: [{ unit: 'LITERS', factor: 1 }, { unit: 'MILLILITERS', factor: 1000 }],
  GRAMS: [{ unit: 'GRAMS', factor: 1 }],
  CANS: [{ unit: 'CANS', factor: 1 }],
  PIECES: [{ unit: 'PIECES', factor: 1 }],
}

/** The unit that gives the shortest number: 0.14 kg is 140 g. */
export function sizeUnitFor(quantity: number, unit: Unit) {
  const small = quantity < 1 ? SIZE_UNITS[unit].find((o) => o.factor > 1) : undefined
  return small ?? SIZE_UNITS[unit].find((o) => o.unit === unit)!
}

const round = (n: number) => parseFloat(n.toFixed(6))

export const toSize = (quantity: number, factor: number) => round(quantity * factor)
export const fromSize = (size: number, factor: number) => round(size / factor)

/** "6 × 140 g", or "10 L" for a single one. `label` translates the unit. */
export function formatPackages(entry: StockEntry, unit: Unit, label: (unit: SizeUnit) => string): string {
  const { unit: sizeUnit, factor } = sizeUnitFor(entry.quantity, unit)
  const size = `${formatNumber(toSize(entry.quantity, factor))} ${label(sizeUnit)}`
  return (entry.count ?? 1) > 1 ? `${entry.count} × ${size}` : size
}
