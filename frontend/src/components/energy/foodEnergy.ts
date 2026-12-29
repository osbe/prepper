import type { Household, Product, StockEntry, Unit } from '../../types'
import { areaOf } from '../checklist/checklist'

/** What Livsmedelsverket says that the average person needs in a day */
export const DEFAULT_KCAL_PER_PERSON_DAY = 2350

/**
 * Usual kcal per 100 g, or 100 ml of what is counted in litres. Averages of foods in Livsmedelsverkets
 * livsmedelsdatabas (CC BY 4.0), 2026-12-29, mixed as in their "Matförrådslista".
 */
export const USUAL_KCAL = {
  porridge: 370,
  pasta: 355,
  bread: 365,
  meat: 145,
  soup: 55,
  vegetables: 40,
  beans: 100,
  fruit: 80,
  nuts: 485,
  milk: 47,
  jam: 280,
  oil: 815,
} as const

const word = (...words: string[]) => new RegExp(`(?<!\\p{L})(${words.join('|')})(?!\\p{L})`, 'u')

/** The first that fits wins, so "fruktsoppa" is a soup and "mjölk" is not "mjöl". */
const NAMES: [RegExp, number][] = [
  [word('kaffe', 'te', 'salt', 'kryddor', 'coffee', 'tea', 'spices'), 0],
  [/sopp|soup/, USUAL_KCAL.soup],
  // Such as canned ravioli. Freeze-dried ones have about four times as much.
  [/^(?!.*(torkad|dried)).*(färdigmat|färdigrätt|ravioli|ready meal)/, 105],
  [/kött|fisk|makrill|korv|meat|fish|tuna|sausage/, USUAL_KCAL.meat],
  [/nötter|mandel|torkad frukt|russin|nuts|almond|dried fruit|raisin/, USUAL_KCAL.nuts],
  [/mjölk|milk/, USUAL_KCAL.milk],
  [/potatismos|pasta|nudlar|spa[gh]+etti|makaron|couscous|bulgur|noodle|instant mash/, USUAL_KCAL.pasta],
  [word('ris', 'rice'), USUAL_KCAL.pasta],
  [/gryn|flingor|mjöl|müsli|oats|cereal|flour/, USUAL_KCAL.porridge],
  [/bröd|kex|skorp|bread|cracker/, USUAL_KCAL.bread],
  // Dried ones have three times as much as canned
  [/^(?!.*(torkad|dried)).*(bönor|linser|kikärt|beans|lentil|chickpea)/, USUAL_KCAL.beans],
  [/sylt|marmelad|choklad|jam|marmalade|chocolate/, USUAL_KCAL.jam],
  [word('olja', '\\p{L}+olja', 'oil'), USUAL_KCAL.oil],
  [/grönsak|majs|tomat|svamp|vegetable|corn|mushroom/, USUAL_KCAL.vegetables],
  [/frukt|bär|fruit|berries/, USUAL_KCAL.fruit],
]

/** A suggestion for someone to accept, never used without that. */
export function guessKcal(name: string): number | null {
  const lower = name.toLowerCase()
  return NAMES.find(([pattern]) => pattern.test(lower))?.[1] ?? null
}

/** How many times 100 g or 100 ml there are in one. Nobody knows how much is in a can. */
const HUNDREDS: Partial<Record<Unit, number>> = { KG: 10, LITERS: 10, GRAMS: 0.01 }

/** Whether it is food in an amount that the energy can be worked out from. */
export const canHaveEnergy = (need: Product) =>
  need.tracking !== 'CHECK' && areaOf(need) === 'FOOD' && HUNDREDS[need.unit] !== undefined

export interface FoodSupply {
  /** Null when no energy is known for any of it */
  days: number | null
  kcalPerPersonDay: number
  /** Items that are left out, because their energy is not known */
  uncounted: StockEntry[]
}

/** How long the food lasts. Best before is not a last day, so old food counts too. */
export function foodSupply(needs: Product[], entries: StockEntry[], household: Household): FoodSupply {
  const kcalPerPersonDay = household.kcalPerPersonDay ?? DEFAULT_KCAL_PER_PERSON_DAY
  const uncounted: StockEntry[] = []
  let total = 0
  let isKnown = false
  for (const need of needs) {
    if (areaOf(need) !== 'FOOD') continue
    for (const entry of entries.filter((e) => e.productId === need.id)) {
      const kcal = entry.kcalPer100 ?? need.kcalPer100
      const hundreds = HUNDREDS[need.unit]
      if (kcal == null || hundreds === undefined) {
        uncounted.push(entry)
      } else {
        isKnown = true
        total += entry.quantity * (entry.count ?? 1) * hundreds * kcal
      }
    }
  }
  return { days: isKnown ? total / (household.people * kcalPerPersonDay) : null, kcalPerPersonDay, uncounted }
}

/** Down to half a day: better to be surprised by more than by less. */
export const wholeOrHalf = (days: number) => Math.floor(days * 2 + 1e-9) / 2
