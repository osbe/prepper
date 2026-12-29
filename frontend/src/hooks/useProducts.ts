import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  answerProduct,
  createProduct,
  deleteProduct,
  getProduct,
  getProductStock,
  getProducts,
  moveProduct,
  addStockEntry,
  updateProduct,
} from '../api/products'
import type { Answer, Category, Product, ProductPayload, StockEntry, StockEntryPayload } from '../types'
import { useBackendStatus } from '../context/useBackendStatus'
import { isBackendUnreachable } from '../api/client'
import { db } from '../offline/db'
import { applyOpsToCache, applyProductOpsToCache, productChanges, productFromPayload } from '../offline/applyOpsToCache'
import { saveQueryCache } from '../offline/queryPersister'

const PRODUCT_OP_TYPES = ['CREATE_PRODUCT', 'UPDATE_PRODUCT', 'DELETE_PRODUCT', 'ANSWER_PRODUCT', 'MOVE_PRODUCT'] as const

async function getPendingProductOps() {
  return db.pendingOps
    .filter((op) => (PRODUCT_OP_TYPES as readonly string[]).includes(op.type))
    .sortBy('createdAt')
}

/** The server's stock figures do not know about changes that are still queued. */
async function withPendingStock(products: Product[], qc: ReturnType<typeof useQueryClient>) {
  const stockOps = await db.pendingOps
    .filter((op) => ['ADD', 'PATCH', 'UPDATE', 'DELETE', 'CHANGE_COUNT'].includes(op.type))
    .sortBy('createdAt')
  if (stockOps.length === 0) return products
  return products.map((product) => {
    const ops = stockOps.filter((op) => op.productId === product.id)
    const cached = qc.getQueryData<StockEntry[]>(['products', product.id, 'stock'])
    if (ops.length === 0 || !cached) return product
    const entries = applyOpsToCache(cached.filter((e) => e.id > 0), ops)
    return { ...product, currentStock: entries.reduce((sum, e) => sum + e.quantity * (e.count ?? 1), 0) }
  })
}

export function makeProductsQueryFn(category: Category | undefined, qc: ReturnType<typeof useQueryClient>) {
  return async () => {
    let products: Product[]
    try {
      products = await getProducts(category)
    } catch (e) {
      if (!isBackendUnreachable(e)) throw e
      // Offline fallback: strip any temp ID products from cache — they'll be re-applied from pending ops
      const prev = qc.getQueryData<Product[]>(['products', category ?? null])
      if (prev) {
        products = prev.filter((p) => p.id > 0)
      } else {
        products = []
        const allQueries = qc.getQueriesData<Product[]>({ queryKey: ['products'] })
        for (const [, data] of allQueries) {
          if (Array.isArray(data) && data.length > 0) {
            products = data.filter((p) => p.id > 0)
            if (category) products = products.filter((p) => p.category === category)
            break
          }
        }
      }
    }

    products = await withPendingStock(products, qc)

    // Always apply pending product ops so offline-created/edited/deleted products are visible
    const ops = await getPendingProductOps()
    if (ops.length > 0) {
      products = applyProductOpsToCache(products, ops)
      if (category) products = products.filter((p) => p.category === category)
    }

    return products
  }
}

export const useProducts = (category?: Category) => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['products', category ?? null],
    queryFn: makeProductsQueryFn(category, qc),
  })
}

export const useProduct = (id: number) => {
  const qc = useQueryClient()
  const withQueued = async (product: Product) => (await withPendingStock([product], qc))[0]
  return useQuery({
    queryKey: ['products', id],
    queryFn: async () => {
      // Temp ID: construct product from the CREATE_PRODUCT pending op
      if (id < 0) {
        const ops = await db.pendingOps
          .filter((op) => (PRODUCT_OP_TYPES as readonly string[]).includes(op.type) && op.productId === id)
          .sortBy('createdAt')
        const createOp = ops.find((op) => op.type === 'CREATE_PRODUCT')
        if (!createOp) return undefined
        const base = productFromPayload(id, createOp.payload as ProductPayload)
        // Apply any subsequent UPDATE ops on this temp product
        const [result] = applyProductOpsToCache([base], ops.filter((op) => op.type !== 'CREATE_PRODUCT'))
        return result ?? base
      }

      try {
        return await withQueued(await getProduct(id))
      } catch (e) {
        if (!isBackendUnreachable(e)) throw e
        const prev = qc.getQueryData<Product>(['products', id])
        if (prev) return withQueued(prev)
        // Scan product list caches to find the product
        const allQueries = qc.getQueriesData<Product[]>({ queryKey: ['products'] })
        for (const [, data] of allQueries) {
          if (Array.isArray(data)) {
            const found = data.find((p) => p.id === id)
            if (found) return withQueued(found)
          }
        }
        throw e
      }
    },
  })
}

/** Reusable queryFn for product stock — used by both useProductStock and the startup prefetch. */
export function makeProductStockQueryFn(id: number, qc: ReturnType<typeof useQueryClient>) {
  return async () => {
    let serverData: StockEntry[]
    try {
      // Temp product IDs have no server stock yet — start from empty
      if (id < 0) {
        serverData = []
      } else {
        serverData = await getProductStock(id)
      }
    } catch (e) {
      if (!isBackendUnreachable(e)) throw e
      // Backend unreachable — fall back to last known server state, stripping
      // pending-op-derived entries (negative IDs) to avoid double-applying ops
      console.warn('[useProductStock] backend unreachable, using stale cache', id)
      const prev = qc.getQueryData<StockEntry[]>(['products', id, 'stock']) ?? []
      serverData = prev.filter((e) => e.id > 0)
    }
    const ops = await db.pendingOps.where('productId').equals(id).sortBy('createdAt')
    return ops.length > 0 ? applyOpsToCache(serverData, ops) : serverData
  }
}

export const useProductStock = (id: number) => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['products', id, 'stock'],
    queryFn: makeProductStockQueryFn(id, qc),
  })
}

export const useCreateProduct = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (payload: ProductPayload): Promise<Product> => {
      if (!isOffline) {
        try {
          return await createProduct(payload)
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      const tempId = -Date.now()
      await db.pendingOps.add({
        type: 'CREATE_PRODUCT',
        productId: tempId,
        entryId: null,
        tempId,
        payload,
        createdAt: Date.now(),
      })
      return productFromPayload(tempId, payload)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      saveQueryCache()
    },
  })
}

export const useUpdateProduct = (id: number) => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (payload: ProductPayload): Promise<Product> => {
      if (!isOffline) {
        try {
          return await updateProduct(id, payload)
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      // Store current state for conflict detection (only meaningful for real server IDs)
      const beforeSnapshot = id > 0 ? qc.getQueryData<Product>(['products', id]) : undefined
      await db.pendingOps.add({
        type: 'UPDATE_PRODUCT',
        productId: id,
        entryId: null,
        tempId: null,
        payload,
        beforeSnapshot,
        createdAt: Date.now(),
      })
      return { id, currentStock: 0, ...qc.getQueryData<Product>(['products', id]), ...productChanges(payload) }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      saveQueryCache()
    },
  })
}

/** Sets the usual energy of several needs. Only works online, and leaves all else as it is. */
export const useSetEnergy = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (changes: { need: Product; kcalPer100: number }[]): Promise<void> => {
      for (const { need, kcalPer100 } of changes) {
        const { name, category, unit, targetQuantity, notes, area, tracking, followsHousehold } = need
        await updateProduct(need.id, {
          name, category, unit, targetQuantity, notes, area, tracking, followsHousehold, kcalPer100,
        })
      }
    },
    // Also after an error: some of them may have been saved
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: ['products'] })
      void saveQueryCache()
    },
  })
}

/** Shows the answer at once, since one answers many in a row. */
export const useAnswerProduct = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationKey: ['answer'],
    mutationFn: async ({ id, answer }: { id: number; answer: Answer | null }): Promise<void> => {
      if (!isOffline && id > 0) {
        try {
          await answerProduct(id, answer)
          return
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      await db.pendingOps.add({
        type: 'ANSWER_PRODUCT',
        productId: id,
        entryId: null,
        tempId: null,
        payload: { answer },
        createdAt: Date.now(),
      })
    },
    onMutate: async ({ id, answer }) => {
      await qc.cancelQueries({ queryKey: ['products', null] })
      qc.setQueryData<Product[]>(['products', null], (old) =>
        old?.map((p) => (p.id === id ? { ...p, answer } : p)))
    },
    onSettled: () => {
      // A refetch before the last answer is saved would show the old one again
      if (qc.isMutating({ mutationKey: ['answer'] }) > 1) return
      void qc.invalidateQueries({ queryKey: ['products'] })
      void qc.invalidateQueries({ queryKey: ['stock'] })
      void saveQueryCache()
    },
  })
}

/** Says where things on the checklist are kept. */
export const useMoveProducts = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (moves: { id: number; location: string | null }[]): Promise<void> => {
      for (const { id, location } of moves) {
        if (!isOffline && id > 0) {
          try {
            await moveProduct(id, location)
            continue
          } catch (e) {
            if (!isBackendUnreachable(e)) throw e
          }
        }
        await db.pendingOps.add({
          type: 'MOVE_PRODUCT',
          productId: id,
          entryId: null,
          tempId: null,
          payload: { location },
          createdAt: Date.now(),
        })
      }
    },
    onSettled: async () => {
      await Promise.all([['products'], ['places']].map((queryKey) => qc.invalidateQueries({ queryKey })))
      void saveQueryCache()
    },
  })
}

export const useDeleteProduct = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (id: number): Promise<void> => {
      if (!isOffline) {
        try {
          await deleteProduct(id)
          return
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      await db.pendingOps.add({
        type: 'DELETE_PRODUCT',
        productId: id,
        entryId: null,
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

/** Everything in store, for all needs. The layout has fetched it at startup. */
export const useAllStock = () => {
  const qc = useQueryClient()
  const { data: products = [], isLoading } = useProducts()
  return useQueries({
    queries: products.map((p) => ({
      queryKey: ['products', p.id, 'stock'],
      queryFn: makeProductStockQueryFn(p.id, qc),
    })),
    combine: (results) => ({
      entries: results.flatMap((r) => r.data ?? []),
      isLoading: isLoading || results.some((r) => r.isLoading),
      isError: results.some((r) => r.isError && !r.data),
    }),
  })
}

export const useAddStockEntry = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async (
      { productId, ...item }: StockEntryPayload & { productId: number },
    ): Promise<StockEntry> => {
      // The same ID for the first try and the queue: the server may have saved it before we lost contact
      const payload = { ...item, operationId: crypto.randomUUID() }
      if (!isOffline && productId > 0) {
        try {
          return await addStockEntry(productId, payload)
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      const tempId = -Date.now()
      const op = { type: 'ADD' as const, productId, entryId: null, tempId, payload, createdAt: Date.now() }
      await db.pendingOps.add(op)
      return applyOpsToCache([], [op])[0]
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] })
      qc.invalidateQueries({ queryKey: ['stock'] })
      qc.invalidateQueries({ queryKey: ['places'] })
      saveQueryCache()
    },
  })
}
