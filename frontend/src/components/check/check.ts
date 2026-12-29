import type { StockEntry } from '../../types'
import { localDate } from '../../localDate'

export const DEFAULT_CHECK_EVERY_MONTHS = 6

/** A round may take a few evenings, and several people may share it. */
const ROUND_DAYS = 30

export const isCheckedThisRound = (entry: StockEntry, today = new Date()) =>
  !!entry.checkedOn && entry.checkedOn > localDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - ROUND_DAYS))

/** Items that nobody has looked at for as long as the household has decided. The server reminds by the same rule. */
export function dueForCheck(entries: StockEntry[], everyMonths: number, today = new Date()): StockEntry[] {
  const limit = localDate(new Date(today.getFullYear(), today.getMonth() - everyMonths, today.getDate()))
  return entries.filter((e) => !e.checkedOn || e.checkedOn <= limit)
}

/** When the item checked longest ago is due again. Null if there is nothing to check. */
export function nextCheck(entries: StockEntry[], everyMonths: number): Date | null {
  const oldest = entries.map((e) => e.checkedOn ?? '').sort()[0]
  if (!oldest) return null
  const [year, month, day] = oldest.split('-').map(Number)
  return new Date(year, month - 1 + everyMonths, day)
}
