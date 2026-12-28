import { createContext } from 'react'

export type SyncStatus = 'idle' | 'pending' | 'syncing' | 'synced'

export interface ConflictInfo {
  productId: number
  productName: string
}

export interface SyncContextValue {
  status: SyncStatus
  pendingCount: number
  prefetching: boolean
  setPrefetching: (v: boolean) => void
  sync: () => Promise<void>
  conflicts: ConflictInfo[]
  clearConflicts: () => void
  /** Edits the server rejected as invalid, or whose target is gone. They were removed. */
  rejectedCount: number
  clearRejected: () => void
  /** The server refuses to save for this login. The edits are kept. */
  isForbidden: boolean
  clearForbidden: () => void
  resolvedProductIds: Map<number, number>
}

export const SyncContext = createContext<SyncContextValue | null>(null)
