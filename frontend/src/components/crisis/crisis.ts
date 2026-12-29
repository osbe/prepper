import type { Area, Household, Product, StockEntry, Unit } from '../../types'
import { localDate } from '../../localDate'
import { groupByArea, needStatus } from '../checklist/checklist'
import { byDate } from '../supplies/supplies'

/** What one looks for first when the power goes. */
const ORDER: Area[] = ['LIGHT', 'WATER', 'FOOD', 'HEAT', 'INFORMATION', 'HEALTH', 'PAPERS', 'OTHER']

/** Kilos, where a litre of food counts as one. Pieces and cans say nothing about how much there is. */
const WEIGHT: Partial<Record<Unit, number>> = { KG: 1, LITERS: 1, GRAMS: 0.001 }

export interface Supply {
  days: number
  perPersonDay: number
  /** Water past its date, which is not counted */
  old: number
}

export interface CrisisSection {
  area: Area
  items: StockEntry[]
  things: Product[]
  missing: Product[]
  unanswered: Product[]
  /** How long water or food lasts, or null when it cannot be said */
  supply: Supply | null
}

function supplyOf(area: Area, needs: Product[], items: StockEntry[], household: Household | null, today: string) {
  if (!household || (area !== 'WATER' && area !== 'FOOD')) return null
  const factorOf = (need: Product) => (area === 'WATER' && need.unit !== 'LITERS' ? 0 : WEIGHT[need.unit] ?? 0)
  const target = needs
    .filter((n) => n.tracking !== 'CHECK' && needStatus(n) !== 'not_needed')
    .reduce((sum, n) => sum + n.targetQuantity * factorOf(n), 0)
  if (target === 0) return null

  let amount = 0
  let old = 0
  for (const item of items) {
    const size = item.quantity * (item.count ?? 1) * factorOf(needs.find((n) => n.id === item.productId)!)
    // Best before is not a last day for food, but the advice is not to drink old water.
    // The server's own mark may be weeks old when there is no contact.
    if (area === 'WATER' && item.expiryDate && item.expiryDate < today) old += size
    else amount += size
  }
  const perDay = target / household.days
  return { days: amount / perDay, perPersonDay: perDay / household.people, old }
}

export function crisisSections(
  needs: Product[], entries: StockEntry[], household: Household | null, today = localDate(),
): CrisisSection[] {
  return groupByArea(needs)
    .sort((a, b) => ORDER.indexOf(a.area) - ORDER.indexOf(b.area))
    .map(({ area, needs: inArea }) => {
      const items = entries.filter((e) => inArea.some((n) => n.id === e.productId)).sort(byDate)
      const things = inArea.filter((n) => n.tracking === 'CHECK')
      return {
        area,
        items,
        things: things.filter((n) => n.answer === 'HAVE'),
        missing: things.filter((n) => n.answer === 'MISSING'),
        unanswered: things.filter((n) => !n.answer),
        supply: supplyOf(area, inArea, items, household, today),
      }
    })
}

/** Counts what a stranger could not find. */
export const countWithoutPlace = (sections: CrisisSection[]) =>
  sections.reduce((sum, s) => sum + [...s.items, ...s.things].filter((x) => !x.location).length, 0)
