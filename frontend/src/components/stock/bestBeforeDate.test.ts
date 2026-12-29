import { describe, it, expect } from 'vitest'
import { EMPTY_DATE, parseBestBefore, toDate } from './bestBeforeDate'

const date = (year: string, month: string, day = '') => toDate({ ...EMPTY_DATE, year, month, day })

describe('toDate', () => {
  it.each([
    ['2027', '2', '', '2027-02-28'],
    ['2028', '2', '', '2028-02-29'],
    ['2027', '11', '5', '2027-11-05'],
    ['2027', '4', '31', null],
    ['2027', '4', '0', null],
    ['2027', '4', '1.5', null],
    ['27', '4', '', null],
    ['2027', '', '', null],
    ['', '4', '', null],
  ])('%s %s %s → %s', (year, month, day, expected) => {
    expect(date(year, month, day)).toBe(expected)
  })

  it('returns what was parsed', () => {
    for (const value of ['2027-02-28', '2030-12-01', '9999-12-31']) expect(toDate(parseBestBefore(value))).toBe(value)
    expect(toDate(parseBestBefore(null))).toBeNull()
  })
})
