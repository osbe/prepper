import { describe, expect, it } from 'vitest'
import type { Place, Product, StockEntry } from '../../types'
import { groupByDate, searchItems } from './supplies'

const item = (id: number, fields: Partial<StockEntry> = {}) =>
  ({ id, productId: 1, subType: null, location: null, notes: null, expiryDate: null, expiryStatus: null, ...fields }) as StockEntry
const ids = (entries: StockEntry[]) => entries.map((e) => e.id)

describe('groupByDate', () => {
  it('puts what to eat first at the top, and items without a date last', () => {
    const groups = groupByDate([
      item(1, { expiryDate: '9999-12-31' }),
      item(2, { expiryDate: '2028-03-01' }),
      item(3, { expiryDate: '2027-01-10', expiryStatus: 'APPROACHING' }),
      item(4, { expiryDate: '2028-01-01' }),
      item(5, { expiryDate: '2026-06-01', expiryStatus: 'EXPIRED' }),
      item(6),
      item(7, { expiryDate: '2027-12-01' }),
    ])
    expect(groups.map((g) => [g.key, ids(g.entries)])).toEqual([
      ['expired', [5]], ['soon', [3]], ['2027', [7]], ['2028', [4, 2]], ['no_date', [1, 6]],
    ])
  })
})

describe('searchItems', () => {
  const needs = [{ id: 1, name: 'Grönsaker' }, { id: 2, name: 'Fisk' }] as Product[]
  const places: Place[] = [{ id: 1, name: 'Källaren' }, { id: 2, name: 'Låda 1', inside: 'Källaren' }]
  const items = [
    item(1, { subType: 'Majs', location: 'Låda 1' }),
    item(2, { subType: 'Ärtor', notes: 'utan lock' }),
    item(3, { productId: 2, subType: 'Tonfisk', location: 'Källaren' }),
  ]
  it.each([
    ['', [1, 2, 3]],
    ['  MAJS ', [1]],
    ['ärt', [2]],
    ['grön', [1, 2]],
    ['källaren', [1, 3]],
    ['grönsaker källaren', [1]],
    ['lock', [2]],
    ['konserver', [3]],
    ['pasta', []],
  ])('"%s" finds %j', (query, expected) => {
    const label = (need: Product) => (need.id === 2 ? 'Konserver' : 'Torrvaror')
    expect(ids(searchItems(items, query, needs, places, label))).toEqual(expected)
  })
})
