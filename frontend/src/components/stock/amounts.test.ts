import { describe, it, expect } from 'vitest'
import type { StockEntry, Unit } from '../../types'
import { formatPackages, fromSize, toSize } from './amounts'

const format = (quantity: number, count: number | undefined, unit: Unit) =>
  formatPackages({ quantity, count } as StockEntry, unit, (u) => u)

describe('formatPackages', () => {
  it.each([
    [0.14, 6, 'KG', '6 × 140 GRAMS'],
    [0.325, 1, 'KG', '325 GRAMS'],
    [1.5, 2, 'KG', '2 × 1.5 KG'],
    [0.33, 6, 'LITERS', '6 × 330 MILLILITERS'],
    [10, undefined, 'LITERS', '10 LITERS'],
    [0.5, 1, 'PIECES', '0.5 PIECES'],
  ] as const)('%s × %s %s', (quantity, count, unit, expected) => {
    expect(format(quantity, count, unit)).toBe(expected)
  })
})

it('sizes survive the way there and back', () => {
  for (let grams = 1; grams < 2000; grams++) {
    expect(toSize(fromSize(grams, 1000), 1000)).toBe(grams)
  }
})
