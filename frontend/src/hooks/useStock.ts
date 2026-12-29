import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import {
  changeStockEntryCount,
  deleteStockEntry,
  getExpiredStock,
  getExpiringStock,
  getKnownItems,
  moveStockEntry,
  putStockEntry,
} from '../api/stock'
import type { KnownItem, StockEntry, StockEntryPayload } from '../types'
import { useBackendStatus } from '../context/useBackendStatus'
import { isBackendUnreachable } from '../api/client'
import { db } from '../offline/db'
import { saveQueryCache } from '../offline/queryPersister'

export const useExpiredStock = () => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['stock', 'expired'],
    queryFn: async () => {
      try {
        return await getExpiredStock()
      } catch (e) {
        if (!isBackendUnreachable(e)) throw e
        return qc.getQueryData<StockEntry[]>(['stock', 'expired']) ?? []
      }
    },
  })
}

export const useExpiringStock = (days = 30) => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['stock', 'expiring', days],
    queryFn: async () => {
      try {
        return await getExpiringStock(days)
      } catch (e) {
        if (!isBackendUnreachable(e)) throw e
        return qc.getQueryData<StockEntry[]>(['stock', 'expiring', days]) ?? []
      }
    },
  })
}

export const useKnownItems = () => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['stock', 'known'],
    queryFn: async () => {
      try {
        return await getKnownItems()
      } catch (e) {
        if (!isBackendUnreachable(e)) throw e
        return qc.getQueryData<KnownItem[]>(['stock', 'known']) ?? []
      }
    },
  })
}

/** Takes packages, or puts them back. The entry disappears when none are left. */
export const useChangeCount = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async ({ entry, change }: { entry: StockEntry; change: number }): Promise<void> => {
      // The same ID for the first try and the queue, or a lost answer would count twice
      const operationId = crypto.randomUUID()
      if (!isOffline && entry.id > 0) {
        try {
          await changeStockEntryCount(entry.id, change, operationId)
          return
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      await db.pendingOps.add({
        type: 'CHANGE_COUNT',
        productId: entry.productId,
        entryId: entry.id,
        tempId: null,
        payload: { change, operationId },
        createdAt: Date.now(),
      })
    },
    // Also after an error: someone else may have taken the last one
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['stock'] })
      saveQueryCache()
    },
  })
}

export const useMoveStock = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (moves: { entry: StockEntry; location: string | null }[]): Promise<void> => {
      for (const { entry, location } of moves) {
        if (!isOffline && entry.id > 0) {
          try {
            await moveStockEntry(entry.id, location)
            continue
          } catch (e) {
            if (!isBackendUnreachable(e)) throw e
          }
        }
        await db.pendingOps.add({
          type: 'MOVE',
          productId: entry.productId,
          entryId: entry.id,
          tempId: null,
          payload: { location },
          createdAt: Date.now(),
        })
      }
    },
    // Also after an error: some of them may have been moved
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['stock'] })
      qc.invalidateQueries({ queryKey: ['places'] })
      saveQueryCache()
    },
  })
}

export const useUpdateStock = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (
      { id, productId, ...payload }: { id: number; productId: number } & StockEntryPayload,
    ): Promise<StockEntry> => {
      if (!isOffline && id > 0) {
        try {
          return await putStockEntry(id, payload)
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      await db.pendingOps.add({
        type: 'UPDATE',
        productId,
        entryId: id,
        tempId: null,
        payload,
        createdAt: Date.now(),
      })
      return { id, productId, ...payload } as StockEntry
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['stock'] })
      qc.invalidateQueries({ queryKey: ['places'] })
      saveQueryCache()
    },
  })
}

export const useDeleteStock = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      if (!isOffline && id > 0) {
        try {
          await deleteStockEntry(id)
          return
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      const foundProductId = findProductIdInCache(qc, id)
      if (foundProductId === null) console.warn('[useDeleteStock] productId not found in cache for entryId', id)
      const productId = foundProductId ?? 0
      await db.pendingOps.add({
        type: 'DELETE',
        productId,
        entryId: id,
        tempId: null,
        payload: null,
        createdAt: Date.now(),
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['stock'] })
      saveQueryCache()
    },
  })
}

/** Scan the TQ cache to find which product owns the given stock entry id. */
function findProductIdInCache(qc: QueryClient, entryId: number): number | null {
  const queries = qc.getQueriesData<StockEntry[]>({ queryKey: ['products'] })
  for (const [key, data] of queries) {
    if (!Array.isArray(key) || key.length !== 3 || key[2] !== 'stock') continue
    if (!Array.isArray(data)) continue
    if (data.some((e) => e.id === entryId)) return key[1] as number
  }
  return null
}
