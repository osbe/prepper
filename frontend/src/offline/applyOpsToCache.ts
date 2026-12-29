import type { Answer, Product, ProductPayload, StockEntry, StockEntryPayload } from '../types'
import { localDate } from '../localDate'
import { syncingOpIds } from './db'
import type { PendingOp } from './db'

/**
 * Applies pending offline ops to a cached stock entry array, producing the locally-correct view.
 * Used both for optimistic UI (after each offline mutation) and for hydration on app restart.
 * May be used on its own result: it starts again from the count that the server gave.
 */
export function applyOpsToCache(entries: StockEntry[], ops: PendingOp[]): StockEntry[] {
  let result = entries.map((e) => {
    const count = e.serverCount ?? e.count ?? 1
    return { ...e, count, serverCount: count }
  })

  for (const op of ops) {
    // Skip ops currently being sent to the server — they're handled by sync directly.
    // This prevents duplication when a refetch sees server data (entry already created)
    // alongside a pending op that hasn't been deleted from Dexie yet.
    if (op.id !== undefined && syncingOpIds.has(op.id)) continue

    if (op.type === 'ADD' && op.tempId !== null) {
      const p = op.payload as StockEntryPayload
      result = [
        ...result,
        {
          id: op.tempId,
          productId: op.productId,
          quantity: p.quantity,
          count: p.count ?? 1,
          serverCount: p.count ?? 1,
          subType: p.subType ?? null,
          purchasedDate: p.purchasedDate ?? null,
          expiryDate: p.expiryDate ?? null,
          location: p.location ?? null,
          notes: p.notes ?? null,
          kcalPer100: p.kcalPer100 ?? null,
          expiryStatus: null,
          checkedOn: localDate(new Date(op.createdAt)),
        },
      ]
    } else if (op.type === 'PATCH' && op.entryId !== null) {
      const { quantity } = op.payload as { quantity: number }
      result = result.map((e) => (e.id === op.entryId ? { ...e, quantity } : e))
    } else if (op.type === 'UPDATE' && op.entryId !== null) {
      const p = op.payload as StockEntryPayload
      result = result.map((e) =>
        e.id === op.entryId
          ? {
              ...e,
              quantity: p.quantity,
              count: p.count ?? e.count,
              subType: p.subType ?? null,
              purchasedDate: p.purchasedDate ?? null,
              expiryDate: p.expiryDate ?? null,
              location: p.location ?? null,
              notes: p.notes ?? null,
              kcalPer100: p.kcalPer100 ?? null,
            }
          : e,
      )
    } else if (op.type === 'CHANGE_COUNT' && op.entryId !== null) {
      const { change } = op.payload as { change: number }
      result = result.map((e) => (e.id === op.entryId ? { ...e, count: e.count + change } : e))
    } else if (op.type === 'CHECK' && op.entryId !== null) {
      const { checkedOn } = op.payload as { checkedOn: string }
      result = result.map((e) => (e.id === op.entryId && checkedOn > (e.checkedOn ?? '') ? { ...e, checkedOn } : e))
    } else if (op.type === 'MOVE' && op.entryId !== null) {
      const { location } = op.payload as { location: string | null }
      result = result.map((e) => (e.id === op.entryId ? { ...e, location } : e))
    } else if (op.type === 'DELETE' && op.entryId !== null) {
      result = result.filter((e) => e.id !== op.entryId)
    } else if (!op.type.endsWith('_PRODUCT')) {
      console.error('[applyOpsToCache] Unrecognised or malformed op, skipping', op)
    }
  }

  return result.filter((e) => e.count > 0)
}

/** Moves a sent change from "queued" to "known by the server" in a cached entry. */
export function settleCount(entry: StockEntry, op: PendingOp): StockEntry {
  if (entry.serverCount === undefined) return entry
  if (op.type === 'CHANGE_COUNT') {
    return { ...entry, serverCount: entry.serverCount + (op.payload as { change: number }).change }
  }
  if (op.type === 'UPDATE') {
    return { ...entry, serverCount: (op.payload as StockEntryPayload).count ?? entry.serverCount }
  }
  return entry
}

/**
 * Applies pending offline product ops to a cached product array, producing the locally-correct view.
 * Used in useProducts query fns so offline-created/edited/deleted products are immediately visible.
 */
export function applyProductOpsToCache(products: Product[], ops: PendingOp[]): Product[] {
  let result = [...products]

  for (const op of ops) {
    if (op.id !== undefined && syncingOpIds.has(op.id)) continue

    if (op.type === 'CREATE_PRODUCT' && op.tempId !== null) {
      result = [...result, productFromPayload(op.tempId, op.payload as ProductPayload)]
    } else if (op.type === 'UPDATE_PRODUCT') {
      const changes = productChanges(op.payload as ProductPayload)
      result = result.map((product) => (product.id === op.productId ? { ...product, ...changes } : product))
    } else if (op.type === 'ANSWER_PRODUCT') {
      const { answer } = op.payload as { answer: Answer | null }
      result = result.map((product) => (product.id === op.productId ? { ...product, answer } : product))
    } else if (op.type === 'MOVE_PRODUCT') {
      const { location } = op.payload as { location: string | null }
      result = result.map((product) => (product.id === op.productId ? { ...product, location } : product))
    } else if (op.type === 'DELETE_PRODUCT') {
      result = result.filter((product) => product.id !== op.productId)
    }
  }

  return result
}

/** What an update changes. Fields that the payload does not mention are left out. */
export function productChanges(p: ProductPayload) {
  return {
    name: p.name,
    category: p.category,
    unit: p.unit,
    targetQuantity: p.targetQuantity,
    notes: p.notes ?? null,
    kcalPer100: p.kcalPer100 ?? null,
    ...(p.area !== undefined && { area: p.area }),
    ...(p.tracking !== undefined && { tracking: p.tracking }),
    ...(p.followsHousehold !== undefined && { followsHousehold: p.followsHousehold }),
  }
}

export const productFromPayload = (id: number, payload: ProductPayload): Product => ({
  id,
  currentStock: 0,
  answer: null,
  ...productChanges(payload),
})
