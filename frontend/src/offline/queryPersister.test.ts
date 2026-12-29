import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { queryClient } from '../queryClient'
import { restoreQueryCache, saveQueryCache } from './queryPersister'

it('restores what was saved, and fetches it again even if it is recent', async () => {
  queryClient.setQueryData(['places'], ['old'])
  await saveQueryCache()
  queryClient.clear()
  await restoreQueryCache()

  expect(queryClient.getQueryData(['places'])).toEqual(['old'])
  await queryClient.prefetchQuery({ queryKey: ['places'], queryFn: () => ['new'], staleTime: 30_000 })
  expect(queryClient.getQueryData(['places'])).toEqual(['new'])
})
