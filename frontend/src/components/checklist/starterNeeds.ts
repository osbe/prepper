import type { Area, Category, Household, Product, ProductPayload, Unit } from '../../types'
import { FOOD_CATEGORIES } from '../../types'
import { USUAL_KCAL } from '../energy/foodEnergy'

const LITERS_PER_PERSON_PER_DAY = 5

// Per adult and week, from Livsmedelsverket's "Matförrådslista". Similar foods are added together.
const FOOD = [
  ['porridge', 'DRY_GOODS', 'KG', 0.35],
  ['pasta', 'DRY_GOODS', 'KG', 0.6],
  ['bread', 'DRY_GOODS', 'KG', 0.63],
  ['meat', 'PRESERVED_FOOD', 'KG', 1.15],
  ['soup', 'PRESERVED_FOOD', 'KG', 1.05],
  ['vegetables', 'PRESERVED_FOOD', 'KG', 1],
  ['beans', 'PRESERVED_FOOD', 'KG', 0.265],
  ['fruit', 'PRESERVED_FOOD', 'KG', 0.73],
  ['nuts', 'DRY_GOODS', 'KG', 0.42],
  ['milk', 'STAPLES', 'LITERS', 2],
  ['jam', 'STAPLES', 'KG', 0.34],
  ['oil', 'STAPLES', 'LITERS', 0.35],
] as const satisfies readonly (readonly [string, Category, Unit, number])[]

const THINGS = [
  ['water_containers', 'WATER'],
  ['pet_food', 'FOOD'],
  ['stove', 'HEAT'],
  ['stove_fuel', 'HEAT'],
  ['matches', 'HEAT'],
  ['blankets', 'HEAT'],
  ['torch', 'LIGHT'],
  ['batteries', 'LIGHT'],
  ['power_bank', 'LIGHT'],
  ['radio', 'INFORMATION'],
  ['phone_numbers', 'INFORMATION'],
  ['medicine', 'HEALTH'],
  ['first_aid', 'HEALTH'],
  ['hygiene', 'HEALTH'],
  ['cash', 'PAPERS'],
] as const satisfies readonly (readonly [string, Area])[]

type StarterKey = `starter.${'water' | (typeof FOOD)[number][0] | (typeof THINGS)[number][0]}`

/** The official advice as a first checklist. Water and food are left out if the household has added its own. */
export function starterNeeds(
  t: (key: StarterKey) => string,
  { people, days }: Household,
  existing: Product[],
): ProductPayload[] {
  const amount = (
    key: StarterKey, area: Area, category: Category, unit: Unit, perPersonPerDay: number,
  ): ProductPayload => ({
    name: t(key), area, category, unit, tracking: 'AMOUNT', followsHousehold: true,
    targetQuantity: Math.round(perPersonPerDay * people * days * 100) / 100,
  })
  const hasWater = existing.some((p) => p.category === 'WATER')
  const hasFood = existing.some((p) => FOOD_CATEGORIES.includes(p.category))

  return [
    ...(hasWater ? [] : [amount('starter.water', 'WATER', 'WATER', 'LITERS', LITERS_PER_PERSON_PER_DAY)]),
    ...(hasFood
      ? []
      : FOOD.map(([key, category, unit, perWeek]) =>
          ({ ...amount(`starter.${key}`, 'FOOD', category, unit, perWeek / 7), kcalPer100: USUAL_KCAL[key] }))),
    ...THINGS.map(([key, area]): ProductPayload => ({
      name: t(`starter.${key}`), area, category: 'OTHER', unit: 'PIECES', tracking: 'CHECK', targetQuantity: 0,
    })),
  ]
}
