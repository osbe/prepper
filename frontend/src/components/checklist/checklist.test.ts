import { describe, it, expect } from 'vitest'
import type { Product } from '../../types'
import { groupByArea, needStatus, progress } from './checklist'
import { starterNeeds } from './starterNeeds'

const need = (overrides: Partial<Product>): Product => ({
  id: 1, name: 'Need', category: 'OTHER', unit: 'KG', targetQuantity: 10, currentStock: 0, notes: null,
  area: 'OTHER', tracking: 'AMOUNT', answer: null, ...overrides,
})

describe('needStatus', () => {
  it.each([
    ['an amount below its target', { currentStock: 9.9 }, 'missing'],
    ['an amount at its target', { currentStock: 10 }, 'done'],
    ['an amount without a target', { targetQuantity: 0 }, 'not_needed'],
    ['an amount marked as not needed', { currentStock: 10, answer: 'NOT_NEEDED' }, 'not_needed'],
    ['a thing nobody has answered', { tracking: 'CHECK', targetQuantity: 0 }, 'unanswered'],
    ['a thing we have', { tracking: 'CHECK', targetQuantity: 0, answer: 'HAVE' }, 'done'],
    ['a thing we lack', { tracking: 'CHECK', targetQuantity: 0, answer: 'MISSING' }, 'missing'],
  ] as const)('%s', (_, overrides, expected) => {
    expect(needStatus(need(overrides))).toBe(expected)
  })
})

it('progress leaves out what is not needed', () => {
  const needs = [need({ currentStock: 10 }), need({}), need({ answer: 'NOT_NEEDED' })]
  expect(progress(needs)).toEqual({ done: 1, total: 2 })
})

it('groups products saved by an older version by their category', () => {
  const old = need({ category: 'WATER' })
  delete old.area
  expect(groupByArea([need({ area: 'LIGHT' }), old]).map((g) => g.area)).toEqual(['WATER', 'LIGHT'])
})

describe('starterNeeds', () => {
  const t = (key: string) => key
  const household = { people: 2, days: 14 }

  it('works out targets for the whole household', () => {
    const needs = starterNeeds(t, household, [])
    expect(needs.find((n) => n.category === 'WATER')?.targetQuantity).toBe(140)
    expect(needs.find((n) => n.name === 'starter.vegetables')?.targetQuantity).toBe(4)
  })

  it('includes pet food', () => {
    expect(starterNeeds(t, household, [])).toContainEqual(
      expect.objectContaining({ name: 'starter.pet_food', area: 'FOOD', tracking: 'CHECK' }),
    )
  })

  it('keeps water and food that are already there', () => {
    const needs = starterNeeds(t, household, [need({ category: 'WATER' }), need({ category: 'DRY_GOODS' })])
    expect(needs.filter((n) => n.tracking === 'AMOUNT')).toEqual([])
    expect(needs.some((n) => n.name === 'starter.radio')).toBe(true)
  })
})
