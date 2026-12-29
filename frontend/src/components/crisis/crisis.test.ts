import { describe, expect, it } from 'vitest'
import type { Product, StockEntry } from '../../types'
import { countWithoutPlace, crisisSections } from './crisis'

const TODAY = '2026-12-29'
const household = { people: 2, days: 7 }
const need = (id: number, more: Partial<Product>) =>
  ({ id, name: `Need ${id}`, tracking: 'AMOUNT', unit: 'KG', area: 'FOOD', category: 'STAPLES', targetQuantity: 7, currentStock: 0, ...more }) as Product
const thing = (id: number, answer: Product['answer'], more: Partial<Product> = {}) =>
  need(id, { tracking: 'CHECK', unit: 'PIECES', area: 'LIGHT', targetQuantity: 0, answer, ...more })
const item = (productId: number, quantity: number, more: Partial<StockEntry> = {}) =>
  ({ id: productId * 100 + quantity, productId, quantity, count: 1, expiryDate: '2030-01-01', location: null, ...more }) as StockEntry

const water = need(1, { area: 'WATER', unit: 'LITERS', category: 'WATER', targetQuantity: 70 })
const supplyOf = (needs: Product[], items: StockEntry[]) => crisisSections(needs, items, household, TODAY)[0].supply

describe('how long it lasts', () => {
  it('leaves out water past its date, whatever the server said last', () => {
    const items = [item(1, 10, { count: 2 }), item(1, 5, { expiryDate: '2026-12-28', expiryStatus: null })]
    expect(supplyOf([water], items)).toEqual({ days: 2, perPersonDay: 5, old: 5 })
  })

  it('adds up food in kilos, also past its best before', () => {
    const needs = [need(2, {}), need(3, { unit: 'GRAMS', targetQuantity: 7000 }), need(4, { unit: 'CANS', targetQuantity: 50 })]
    const items = [item(2, 3, { expiryDate: '2026-01-01' }), item(3, 1000), item(4, 40)]
    expect(supplyOf(needs, items)?.days).toBeCloseTo(2)
  })

  it('says nothing without a target or a household', () => {
    expect(supplyOf([need(2, { targetQuantity: 0 })], [item(2, 3)])).toBeNull()
    expect(crisisSections([water], [item(1, 10)], null, TODAY)[0].supply).toBeNull()
  })
})

it('puts light first, and tells what one has from what one lacks', () => {
  const needs = [water, thing(5, 'HAVE'), thing(6, 'MISSING'), thing(7, null), thing(8, 'NOT_NEEDED'), thing(9, 'HAVE', { location: 'Hall' })]
  const sections = crisisSections(needs, [item(1, 10)], household, TODAY)
  expect(sections.map((s) => s.area)).toEqual(['LIGHT', 'WATER'])
  const ids = (list: Product[]) => list.map((n) => n.id)
  expect([ids(sections[0].things), ids(sections[0].missing), ids(sections[0].unanswered)]).toEqual([[5, 9], [6], [7]])
  expect(countWithoutPlace(sections)).toBe(2)
})
