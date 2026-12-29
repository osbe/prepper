import { describe, expect, it } from 'vitest'
import type { Product, StockEntry } from '../../types'
import en from '../../i18n/locales/en'
import sv from '../../i18n/locales/sv'
import { starterNeeds } from '../checklist/starterNeeds'
import { USUAL_KCAL, canHaveEnergy, foodSupply, guessKcal, wholeOrHalf } from './foodEnergy'

const household = { people: 2, days: 7, kcalPerPersonDay: 2000 }
const need = (id: number, more: Partial<Product>) =>
  ({ id, name: 'Food', tracking: 'AMOUNT', unit: 'KG', area: 'FOOD', category: 'STAPLES', ...more }) as Product
const item = (productId: number, quantity: number, more: Partial<StockEntry> = {}) =>
  ({ id: productId, productId, quantity, count: 1, expiryDate: '2020-01-01', ...more }) as StockEntry

describe('foodSupply', () => {
  it('adds up kilos, grams and litres, also past the best before', () => {
    const needs = [need(1, { kcalPer100: 400 }), need(2, { unit: 'GRAMS', kcalPer100: 200 }), need(3, { unit: 'LITERS', kcalPer100: 100 })]
    const supply = foodSupply(needs, [item(1, 0.5, { count: 2 }), item(2, 1000), item(3, 2)], household)
    expect(supply).toEqual({ days: 2, kcalPerPersonDay: 2000, uncounted: [] })
  })

  it('goes by the package when it says something else, also zero', () => {
    const needs = [need(1, { kcalPer100: 400 })]
    expect(foodSupply(needs, [item(1, 1, { kcalPer100: 200 })], household).days).toBe(0.5)
    expect(foodSupply(needs, [item(1, 1, { kcalPer100: 0 })], household).days).toBe(0)
  })

  it('leaves out what it cannot know and says so', () => {
    const cans = item(2, 40)
    const unknown = item(3, 1)
    const needs = [need(1, { kcalPer100: 400 }), need(2, { unit: 'CANS', kcalPer100: 100 }), need(3, {}), need(4, { area: 'WATER' })]
    expect(foodSupply(needs, [item(1, 1), cans, unknown, item(4, 9)], household)).toMatchObject({ days: 1, uncounted: [cans, unknown] })
    expect(foodSupply(needs, [unknown], household).days).toBeNull()
  })

  it('uses the average need for data from an older version', () => {
    expect(foodSupply([], [], { people: 2, days: 7 }).kcalPerPersonDay).toBe(2350)
  })
})

it('lets the whole starting checklist last about as long as it should', () => {
  const needs = starterNeeds((key) => key, { people: 3, days: 7 }, [])
    .map((payload, id) => ({ ...payload, id, currentStock: 0, notes: null }) as Product)
  const items = needs.filter(canHaveEnergy).map((n) => item(n.id, n.targetQuantity))
  const { days, uncounted } = foodSupply(needs, items, { people: 3, days: 7 })
  expect(uncounted).toEqual([])
  expect(days).toBeGreaterThan(6.5)
  expect(days).toBeLessThan(7.5)
})

describe('guessKcal', () => {
  it.each(Object.entries(USUAL_KCAL))('knows %s in both languages', (key, kcal) => {
    const starter = key as keyof typeof USUAL_KCAL
    expect(guessKcal(sv.starter[starter])).toBe(kcal)
    expect(guessKcal(en.starter[starter])).toBe(kcal)
  })

  it.each([
    ['Ris', 355], ['Rice', 355], ['Crisps', null], ['Kaffe', 0], ['Köttsoppa', 55], ['Rapsolja', 815],
    ['Torkade bönor', null], ['Färdigmat', 105], ['Frystorkad färdigmat', null], ['Något annat', null],
  ])('%s: %s', (name, kcal) => {
    expect(guessKcal(name)).toBe(kcal)
  })
})

it('rounds down to half a day', () => {
  expect([6.99, 6.5, 6.49, 0.4].map(wholeOrHalf)).toEqual([6.5, 6.5, 6, 0])
})
