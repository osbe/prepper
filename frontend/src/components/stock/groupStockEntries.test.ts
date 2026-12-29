import { describe, it, expect } from 'vitest'
import type { StockEntry } from '../../types'
import { groupStockEntries } from './groupStockEntries'

const can = (id: number, over: Partial<StockEntry> = {}) =>
  ({ id, productId: 1, quantity: 0.14, subType: 'Corn', expiryDate: '2026-07-31', ...over }) as StockEntry

describe('groupStockEntries', () => {
  it('counts identical cans as one group', () => {
    expect(groupStockEntries([can(1), can(2), can(3)]).map((g) => g.count)).toEqual([3])
  })

  it('keeps different products, items and dates apart, earliest first', () => {
    const groups = groupStockEntries([
      can(1, { expiryDate: '2028-01-01' }),
      can(2),
      can(3, { subType: 'Peas' }),
      can(4, { productId: 2 }),
    ])
    expect(groups.map((g) => g.representative.id)).toEqual([2, 3, 4, 1])
  })
})
