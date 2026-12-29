import { NO_EXPIRY_DATE } from '../../types'

export interface BestBeforeValue {
  year: string
  month: string
  day: string
  noDate: boolean
}

export const EMPTY_DATE: BestBeforeValue = { year: '', month: '', day: '', noDate: false }

export function parseBestBefore(date: string | null | undefined): BestBeforeValue {
  if (!date) return EMPTY_DATE
  if (date === NO_EXPIRY_DATE) return { ...EMPTY_DATE, noDate: true }
  const [year, month, day] = date.split('-').map((part) => String(parseInt(part)))
  return { year, month, day, noDate: false }
}

const daysInMonth = (year: string, month: string) => new Date(Number(year), Number(month), 0).getDate()

/** Null while something is missing. Many packages only say month and year, which means the end of that month. */
export function toDate({ year, month, day, noDate }: BestBeforeValue): string | null {
  if (noDate) return NO_EXPIRY_DATE
  if (!/^20\d\d$/.test(year) || !month) return null
  const last = daysInMonth(year, month)
  const chosen = day ? Number(day) : last
  if (!Number.isInteger(chosen) || chosen < 1 || chosen > last) return null
  return `${year}-${month.padStart(2, '0')}-${String(chosen).padStart(2, '0')}`
}
