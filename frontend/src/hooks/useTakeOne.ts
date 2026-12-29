import { useState } from 'react'
import type { StockEntry } from '../types'
import { useAddStockEntry } from './useProducts'
import { useChangeCount } from './useStock'

/** Takes packages, and can put them back. */
export function useTakeOne() {
  const changeCount = useChangeCount()
  const addStock = useAddStockEntry()
  const [taken, setTaken] = useState<{ entry: StockEntry; packages: number; isGone: boolean } | null>(null)

  const take = (entry: StockEntry, packages = 1) => {
    addStock.reset()
    const isGone = packages >= (entry.count ?? 1)
    changeCount.mutate({ entry, change: -packages }, { onSuccess: () => setTaken({ entry, packages, isGone }) })
  }

  const undo = () => {
    if (!taken) return
    const { entry, packages, isGone } = taken
    setTaken(null)
    if (!isGone) {
      changeCount.mutate({ entry, change: packages })
      return
    }
    // The last one took the entry with it
    const { productId, quantity, subType, purchasedDate, expiryDate, location, notes } = entry
    addStock.mutate({ productId, quantity, count: packages, subType, purchasedDate, expiryDate, location, notes })
  }

  return {
    take,
    undo,
    taken,
    clearTaken: () => setTaken(null),
    isPending: changeCount.isPending || addStock.isPending,
    error: changeCount.error ?? addStock.error,
  }
}
