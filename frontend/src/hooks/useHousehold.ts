import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getHousehold, saveHousehold } from '../api/household'
import { isBackendUnreachable } from '../api/client'
import { saveQueryCache } from '../offline/queryPersister'
import type { Household, ProductPayload } from '../types'

const KEY = ['household']

export function makeHouseholdQueryFn(qc: ReturnType<typeof useQueryClient>) {
  return async () => {
    try {
      return await getHousehold()
    } catch (e) {
      const prev = qc.getQueryData<Household | null>(KEY)
      if (isBackendUnreachable(e) && prev !== undefined) return prev
      throw e
    }
  }
}

export const useHousehold = () => {
  const qc = useQueryClient()
  return useQuery({ queryKey: KEY, queryFn: makeHouseholdQueryFn(qc) })
}

/** Only works online: the server recalculates every target. */
export const useSaveHousehold = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ household, starterNeeds }: { household: Household; starterNeeds?: ProductPayload[] }) =>
      saveHousehold(household, starterNeeds),
    onSuccess: async (saved) => {
      qc.setQueryData(KEY, saved)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['products'] }),
        qc.invalidateQueries({ queryKey: ['stock'] }),
      ])
      void saveQueryCache()
    },
  })
}
