import { describe, expect, it } from 'vitest'
import type { StockEntry } from '../../types'
import { localDate } from '../../localDate'
import { dueForCheck, isCheckedThisRound, nextCheck } from './check'

const today = new Date(2026, 11, 29, 23, 30)
const item = (checkedOn: string | null | undefined) => ({ id: 1, checkedOn }) as StockEntry

it.each([
  ['2026-12-29', true], ['2026-11-30', true], ['2026-11-29', false], [null, false], [undefined, false],
])('checked on %s belongs to this round: %s', (date, expected) => {
  expect(isCheckedThisRound(item(date), today)).toBe(expected)
})

describe('dueForCheck', () => {
  it('counts what was checked too long ago or never', () => {
    const items = ['2026-06-29', '2026-06-30', null].map(item)
    expect(dueForCheck(items, 6, today)).toEqual([items[0], items[2]])
  })
})

it('nextCheck follows the item checked longest ago', () => {
  expect(localDate(nextCheck([item('2026-12-29'), item('2026-10-05')], 6)!)).toBe('2027-04-05')
  expect(nextCheck([], 6)).toBeNull()
})
