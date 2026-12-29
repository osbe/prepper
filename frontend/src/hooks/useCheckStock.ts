import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isBackendUnreachable } from '../api/client'
import { checkStockEntry } from '../api/stock'
import { useBackendStatus } from '../context/useBackendStatus'
import { localDate } from '../localDate'
import { db } from '../offline/db'
import { saveQueryCache } from '../offline/queryPersister'
import type { StockEntry } from '../types'

/** Notes that the items are still there today. */
export const useCheckStock = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (entries: StockEntry[]): Promise<void> => {
      const checkedOn = localDate()
      for (const entry of entries) {
        if (!isOffline && entry.id > 0) {
          try {
            await checkStockEntry(entry.id, checkedOn)
            continue
          } catch (e) {
            if (!isBackendUnreachable(e)) throw e
          }
        }
        await db.pendingOps.add({
          type: 'CHECK',
          productId: entry.productId,
          entryId: entry.id,
          tempId: null,
          payload: { checkedOn },
          createdAt: Date.now(),
        })
      }
    },
    // Also after an error: some may be done, and one may be gone
    onSettled: async (_data, _error, entries) => {
      const needs = new Set(entries.map((e) => e.productId))
      await Promise.all([...needs].map((id) => qc.invalidateQueries({ queryKey: ['products', id, 'stock'] })))
      void saveQueryCache()
    },
  })
}
