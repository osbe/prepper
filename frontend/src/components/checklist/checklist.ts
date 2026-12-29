import type { Area, Category, Product } from '../../types'
import { AREAS } from '../../types'

const CATEGORY_AREAS: Record<Category, Area> = {
  WATER: 'WATER',
  PRESERVED_FOOD: 'FOOD',
  DRY_GOODS: 'FOOD',
  FREEZE_DRIED: 'FOOD',
  STAPLES: 'FOOD',
  MEDICINE: 'HEALTH',
  FUEL: 'HEAT',
  OTHER: 'OTHER',
}

export const areaOf = (need: Product): Area => need.area ?? CATEGORY_AREAS[need.category]

export type NeedStatus = 'done' | 'missing' | 'unanswered' | 'not_needed'

export function needStatus(need: Product): NeedStatus {
  if (need.answer === 'NOT_NEEDED') return 'not_needed'
  if (need.tracking === 'CHECK') {
    if (!need.answer) return 'unanswered'
    return need.answer === 'HAVE' ? 'done' : 'missing'
  }
  // A target of 0 means that the household has chosen not to aim for any amount
  if (need.targetQuantity === 0) return 'not_needed'
  return need.currentStock >= need.targetQuantity ? 'done' : 'missing'
}

export interface Progress {
  done: number
  total: number
}

/** What the household does not need is left out of the count. */
export function progress(needs: Product[]): Progress {
  const counted = needs.map(needStatus).filter((s) => s !== 'not_needed')
  return { done: counted.filter((s) => s === 'done').length, total: counted.length }
}

export function groupByArea(products: Product[]): { area: Area; needs: Product[] }[] {
  return AREAS.map((area) => ({ area, needs: products.filter((p) => areaOf(p) === area) })).filter(
    ({ needs }) => needs.length > 0,
  )
}
