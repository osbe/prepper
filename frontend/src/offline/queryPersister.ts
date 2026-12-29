import { dehydrate, hydrate, type DehydratedState } from '@tanstack/react-query'
import { queryClient } from '../queryClient'
import { db } from './db'

const KEY = 'tq'
const API_CACHE = 'api-cache' // the service worker's cache, named in vite.config.ts

export async function saveQueryCache(): Promise<void> {
  const state = dehydrate(queryClient, {
    shouldDehydrateQuery: (q) => q.queryKey[0] !== '__health__' && q.state.status === 'success',
  })
  await db.queryCache.put({ id: KEY, state, savedAt: Date.now() })
}

export async function restoreQueryCache(): Promise<void> {
  const snap = await db.queryCache.get(KEY)
  // However old it is: in a crisis it may be the only answer there is
  if (!snap) return
  hydrate(queryClient, snap.state as DehydratedState)
  // Show it, but fetch again at once: someone else may have changed something a second ago
  await queryClient.invalidateQueries({ refetchType: 'none' })
}

/** Removes everything read from the server. Pending ops are left alone. */
export async function clearQueryCache(): Promise<void> {
  await db.queryCache.clear()
  if ('caches' in window) await caches.delete(API_CACHE)
}
