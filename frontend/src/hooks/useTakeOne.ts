import { useState } from 'react'
import type { StockEntry } from '../types'
import { useAddStockEntry } from './useProducts'
import { useChangeCount } from './useStock'

/** Takes one package, and can put it back. */
export function useTakeOne() {
  const changeCount = useChangeCount()
  const addStock = useAddStockEntry()
  const [taken, setTaken] = useState<StockEntry | null>(null)

  const take = (entry: StockEntry) => {
    addStock.reset()
    changeCount.mutate({ entry, change: -1 }, { onSuccess: () => setTaken(entry) })
  }

  const undo = () => {
    if (!taken) return
    setTaken(null)
    if ((taken.count ?? 1) > 1) {
      changeCount.mutate({ entry: taken, change: 1 })
      return
    }
    // The last one took the entry with it
    const { productId, quantity, subType, purchasedDate, expiryDate, location, notes } = taken
    addStock.mutate({ productId, quantity, count: 1, subType, purchasedDate, expiryDate, location, notes })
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
