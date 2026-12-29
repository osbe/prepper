import { describe, it, expect } from 'vitest'
import { applyOpsToCache, settleCount, applyProductOpsToCache } from './applyOpsToCache'
import type { Product, StockEntry } from '../types'
import type { PendingOp } from './db'

const entry = (id: number, quantity = 5): StockEntry => ({
  id,
  productId: 1,
  quantity,
  subType: null,
  purchasedDate: null,
  expiryDate: null,
  location: null,
  notes: null,
  expiryStatus: null,
})

const op = (overrides: Partial<PendingOp>): PendingOp => ({
  type: 'ADD',
  productId: 1,
  entryId: null,
  tempId: null,
  payload: null,
  createdAt: Date.now(),
  ...overrides,
})

describe('applyOpsToCache', () => {
  it('ADD appends a new entry with tempId', () => {
    const result = applyOpsToCache(
      [entry(1)],
      [op({ type: 'ADD', tempId: -100, payload: { quantity: 3, subType: 'Penne', expiryDate: '2026-01-01' } })],
    )
    expect(result).toHaveLength(2)
    expect(result[1]).toMatchObject({ id: -100, quantity: 3, subType: 'Penne', expiryDate: '2026-01-01' })
  })

  it('PATCH updates the matching entry quantity', () => {
    const result = applyOpsToCache(
      [entry(1, 5), entry(2, 10)],
      [op({ type: 'PATCH', entryId: 1, payload: { quantity: 2 } })],
    )
    expect(result[0].quantity).toBe(2)
    expect(result[1].quantity).toBe(10)
  })

  it('UPDATE replaces matching entry fields', () => {
    const result = applyOpsToCache(
      [entry(1, 5)],
      [op({ type: 'UPDATE', entryId: 1, payload: { quantity: 8, subType: 'Fusilli', location: 'Shelf B' } })],
    )
    expect(result[0]).toMatchObject({ quantity: 8, subType: 'Fusilli', location: 'Shelf B' })
  })

  it('DELETE removes the matching entry', () => {
    const result = applyOpsToCache([entry(1), entry(2)], [op({ type: 'DELETE', entryId: 1 })])
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(2)
  })

  it('applies multiple ops in order', () => {
    const result = applyOpsToCache(
      [entry(1, 5)],
      [
        op({ type: 'ADD', tempId: -100, payload: { quantity: 3 } }),
        op({ type: 'PATCH', entryId: 1, payload: { quantity: 1 } }),
        op({ type: 'DELETE', entryId: -100 }),
      ],
    )
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 1, quantity: 1 })
  })

  it('ignores ops with unknown entryId', () => {
    const original = [entry(1)]
    const result = applyOpsToCache(original, [op({ type: 'DELETE', entryId: 999 })])
    expect(result).toMatchObject(original)
  })

  it('returns empty array when all entries are deleted', () => {
    const result = applyOpsToCache([entry(1)], [op({ type: 'DELETE', entryId: 1 })])
    expect(result).toHaveLength(0)
  })
})

describe('applyProductOpsToCache', () => {
  const radio: Product = {
    id: 1, name: 'Radio', category: 'OTHER', unit: 'PIECES', targetQuantity: 0, currentStock: 0, notes: null, kcalPer100: null,
    area: 'INFORMATION', tracking: 'CHECK', answer: null, followsHousehold: false,
  }

  it('ANSWER_PRODUCT sets the answer, and the last one wins', () => {
    const answers = (['HAVE', 'MISSING'] as const).map((answer) => op({ type: 'ANSWER_PRODUCT', payload: { answer } }))
    expect(applyProductOpsToCache([radio], answers)).toEqual([{ ...radio, answer: 'MISSING' }])
  })

  it('UPDATE_PRODUCT queued by an older version keeps area and type', () => {
    const payload = { name: 'Radio 2', category: 'OTHER', unit: 'PIECES', targetQuantity: 0 }
    expect(applyProductOpsToCache([radio], [op({ type: 'UPDATE_PRODUCT', payload })])).toEqual([
      { ...radio, name: 'Radio 2' },
    ])
  })

  describe('count', () => {
    const take = (change = -1) => op({ type: 'CHANGE_COUNT', entryId: 1, payload: { change, operationId: 'x' } })
    const counts = (entries: StockEntry[]) => entries.map((e) => e.count)

    it('adds up the changes, and applying them again gives the same result', () => {
      const once = applyOpsToCache([{ ...entry(1), count: 6 }], [take(), take()])
      expect(counts(once)).toEqual([4])
      expect(counts(applyOpsToCache(once, [take(), take()]))).toEqual([4])
      expect(counts(applyOpsToCache(once, [take(), take(), take()]))).toEqual([3])
    })

    it('hides the entry when the last one is taken', () => {
      expect(applyOpsToCache([{ ...entry(1), count: 1 }], [take()])).toEqual([])
    })

    it('counts entries saved by older versions as one', () => {
      expect(counts(applyOpsToCache([entry(1)], [take(2)]))).toEqual([3])
    })

    it('keeps the count when a change has been sent and the rest is still queued', () => {
      const [shown] = applyOpsToCache([{ ...entry(1), count: 6 }], [take(), take()])
      const settled = settleCount(shown, take())
      expect(counts(applyOpsToCache([settled], [take()]))).toEqual([4])
      expect(counts(applyOpsToCache([settleCount(settled, take())], []))).toEqual([4])
    })

    it('an edit without a count leaves it alone', () => {
      const edit = op({ type: 'UPDATE', entryId: 1, payload: { quantity: 2 } })
      expect(counts(applyOpsToCache([{ ...entry(1), count: 6 }], [take(), edit]))).toEqual([5])
    })
  })

  it('CHECK keeps the latest date, like the server', () => {
    const check = (checkedOn: string) => op({ type: 'CHECK', entryId: 1, payload: { checkedOn } })
    const [checked] = applyOpsToCache([entry(1)], [check('2026-12-02'), check('2026-12-01')])
    expect(checked.checkedOn).toBe('2026-12-02')
  })

  it('MOVE changes only the place', () => {
    const [moved] = applyOpsToCache([entry(1)], [op({ type: 'MOVE', entryId: 1, payload: { location: 'Attic' } })])
    expect(moved).toMatchObject({ ...entry(1), location: 'Attic' })
  })
})
