import type { StockEntry } from '../../types'

export interface GroupedEntry {
  entries: StockEntry[]
  representative: StockEntry
  count: number
}

/** Merges identical batches, such as six cans of the same kind and date. Earliest date first. */
export function groupStockEntries(stock: StockEntry[]): GroupedEntry[] {
  const map = new Map<string, StockEntry[]>()
  for (const e of stock) {
    const key = [e.productId, e.quantity, e.subType ?? '', e.expiryDate ?? '', e.location ?? ''].join('|')
    const group = map.get(key) ?? []
    group.push(e)
    map.set(key, group)
  }
  return Array.from(map.values())
    .map(entries => ({ entries, representative: entries[0], count: entries.length }))
    .sort((a, b) => {
      const dateA = a.representative.expiryDate
      const dateB = b.representative.expiryDate
      if (!dateA && !dateB) return 0
      if (!dateA) return 1
      if (!dateB) return -1
      return dateA.localeCompare(dateB)
    })
}
