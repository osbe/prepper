import type { Place, Product, StockEntry } from '../../types'
import { NO_EXPIRY_DATE } from '../../types'
import { findPlace } from '../places/placeLabel'

const NO_DATE_LAST = '9999-12-31'

export const byDate = (a: StockEntry, b: StockEntry) =>
  (a.expiryDate ?? NO_DATE_LAST).localeCompare(b.expiryDate ?? NO_DATE_LAST)

/** Finds items by what they are called, count towards or are kept in. Every word must match something. */
export function searchItems(
  entries: StockEntry[], query: string, needs: Product[], places: Place[], needLabel: (need: Product) => string,
): StockEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return entries
  return entries.filter((entry) => {
    const need = needs.find((n) => n.id === entry.productId)
    const text = [
      entry.subType, entry.notes, entry.location, findPlace(places, entry.location)?.inside, need?.name,
      need && needLabel(need),
    ].filter(Boolean).join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

export interface DateGroup {
  /** A year for what is neither past its date nor close to it */
  key: 'expired' | 'soon' | 'no_date' | `${number}`
  entries: StockEntry[]
}

/** What to eat first comes first. The server decides what is expired or close to it. */
export function groupByDate(entries: StockEntry[]): DateGroup[] {
  const keyOf = (entry: StockEntry): DateGroup['key'] => {
    if (!entry.expiryDate || entry.expiryDate === NO_EXPIRY_DATE) return 'no_date'
    if (entry.expiryStatus === 'EXPIRED') return 'expired'
    if (entry.expiryStatus === 'APPROACHING') return 'soon'
    return entry.expiryDate.slice(0, 4) as `${number}`
  }
  const groups = new Map<DateGroup['key'], StockEntry[]>([['expired', []], ['soon', []]])
  for (const entry of [...entries].sort(byDate)) {
    const key = keyOf(entry)
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }
  return [...groups].map(([key, items]) => ({ key, entries: items })).filter((g) => g.entries.length > 0)
}
