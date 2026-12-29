import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deletePlace, getPlaces, renamePlace, savePlace } from '../api/places'
import { isBackendUnreachable } from '../api/client'
import { useBackendStatus } from '../context/useBackendStatus'
import { applyPlaceOps } from '../offline/applyPlaceOps'
import { db } from '../offline/db'
import { saveQueryCache } from '../offline/queryPersister'
import type { Place } from '../types'

const KEY = ['places']

export function makePlacesQueryFn(qc: ReturnType<typeof useQueryClient>) {
  return async () => {
    let places: Place[]
    try {
      places = await getPlaces()
    } catch (e) {
      const prev = qc.getQueryData<Place[]>(KEY)
      if (!isBackendUnreachable(e) || !prev) throw e
      places = prev
    }
    return applyPlaceOps(places, await db.pendingOps.orderBy('createdAt').toArray())
  }
}

export const usePlaces = () => {
  const qc = useQueryClient()
  return useQuery({ queryKey: KEY, queryFn: makePlacesQueryFn(qc) })
}

export const useSavePlace = () => {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  return useMutation({
    mutationFn: async ({ name, inside }: { name: string; inside: string | null }): Promise<void> => {
      if (!isOffline) {
        try {
          await savePlace(name, inside)
          return
        } catch (e) {
          if (!isBackendUnreachable(e)) throw e
        }
      }
      await db.pendingOps.add({
        type: 'SAVE_PLACE',
        productId: 0,
        entryId: null,
        tempId: null,
        payload: { name, inside },
        createdAt: Date.now(),
      })
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: KEY })
      void saveQueryCache()
    },
  })
}

/** Only works online, like deleting: other changes refer to a place by its name. */
export const useRenamePlace = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => renamePlace(id, name),
    onSuccess: async () => {
      await Promise.all([KEY, ['products'], ['stock']].map((queryKey) => qc.invalidateQueries({ queryKey })))
      void saveQueryCache()
    },
  })
}

export const useDeletePlace = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deletePlace(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
