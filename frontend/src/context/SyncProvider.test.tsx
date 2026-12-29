import 'fake-indexeddb/auto'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, type DehydratedState } from '@tanstack/react-query'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import client from '../api/client'
import { db } from '../offline/db'
import { AuthContext } from './AuthContext'
import { BackendStatusContext } from './BackendStatusContext'
import { SyncProvider } from './SyncProvider'
import { useSync } from './useSync'
import { queryClient as appQueryClient } from '../queryClient'

const server = vi.fn<(config: InternalAxiosRequestConfig) => { status: number; data?: unknown }>()

client.defaults.adapter = async (config) => {
  const { status, data = null } = server(config)
  const response = { status, data, statusText: '', headers: {}, config }
  if (status >= 400) throw new AxiosError(`HTTP ${status}`, 'ERR', config, null, response)
  return response
}

function Probe() {
  const { sync, rejectedCount, isForbidden } = useSync()
  return (
    <>
      <button onClick={() => void sync()}>sync</button>
      <p>rejected {rejectedCount}</p>
      <p>{isForbidden ? 'forbidden' : 'allowed'}</p>
    </>
  )
}

function setup(canWrite = true, queryClient = new QueryClient()) {
  const auth = { user: { username: 'test', roles: [], canWrite }, logout: async () => {} }
  render(
    <QueryClientProvider client={queryClient}>
      <BackendStatusContext.Provider value={false}>
        <AuthContext.Provider value={auth}>
          <SyncProvider>
            <Probe />
          </SyncProvider>
        </AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
}

const queuePatch = (entryId: number) =>
  db.pendingOps.add({
    type: 'PATCH',
    productId: 1,
    entryId,
    tempId: null,
    payload: { quantity: 5 },
    createdAt: entryId,
  })

/** Edits are synced when the app starts. Waits for that, and for any unwanted extra requests. */
async function settle(expectedCalls: number) {
  await waitFor(() => expect(server).toHaveBeenCalledTimes(expectedCalls))
  await act(() => new Promise((r) => setTimeout(r, 50)))
  expect(server).toHaveBeenCalledTimes(expectedCalls)
}

beforeEach(async () => {
  server.mockReset()
  await db.pendingOps.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('SyncProvider keeps queued edits the server has not accepted', () => {
  it.each([
    [401, 'not logged in'],
    [403, 'no write access'],
    [408, 'request timeout'],
    [429, 'too many requests'],
  ])('keeps the whole queue and stops on %i (%s)', async (status) => {
    server.mockReturnValue({ status })
    await queuePatch(1)
    await queuePatch(2)
    setup()

    await settle(1)

    expect(await db.pendingOps.count()).toBe(2)
  })

  it('removes edits the server accepted', async () => {
    server.mockReturnValue({ status: 200, data: {} })
    await queuePatch(1)
    await queuePatch(2)
    setup()

    await settle(2)

    expect(await db.pendingOps.count()).toBe(0)
  })

  it('sends a batch added offline exactly once, and its later edits to the real id', async () => {
    server.mockImplementation((c) => ({ status: 200, data: c.method === 'post' ? { id: 77, productId: 1 } : {} }))
    await db.pendingOps.add({
      type: 'ADD', productId: 1, entryId: null, tempId: -5, payload: { quantity: 3 }, createdAt: 1,
    })
    await db.pendingOps.add({
      type: 'PATCH', productId: 1, entryId: -5, tempId: null, payload: { quantity: 2 }, createdAt: 2,
    })
    setup()

    await settle(2)

    expect(server.mock.calls.map(([c]) => `${c.method} ${c.url}`)).toEqual(['post /products/1/stock', 'patch /stock/77'])
    expect(await db.pendingOps.count()).toBe(0)
  })

  it('sends a take again with the same ID when the answer was lost', async () => {
    server.mockReturnValueOnce({ status: 503 }).mockReturnValue({ status: 204 })
    await db.pendingOps.add({
      type: 'CHANGE_COUNT', productId: 1, entryId: 7, tempId: null, payload: { change: -1, operationId: 'a' }, createdAt: 1,
    })
    setup()
    await settle(1)
    act(() => screen.getByText('sync').click())
    await settle(2)

    expect(server.mock.calls.map(([c]) => JSON.parse(c.data))).toEqual(Array(2).fill({ change: -1, operationId: 'a' }))
    expect(await db.pendingOps.count()).toBe(0)
  })

  it('saves the counts on the device after sending, for the next start offline', async () => {
    server.mockReturnValue({ status: 204 })
    const key = ['products', 1, 'stock']
    appQueryClient.setQueryData(key, [{ id: 7, productId: 1, quantity: 1, count: 5, serverCount: 6 }])
    await db.pendingOps.add({
      type: 'CHANGE_COUNT', productId: 1, entryId: 7, tempId: null, payload: { change: -1, operationId: 'a' }, createdAt: 1,
    })
    setup(true, appQueryClient)
    await settle(1)

    const saved = await db.queryCache.get('tq')
    const { queries } = saved!.state as DehydratedState
    expect(queries.find((q) => q.queryKey[1] === 1)!.state.data).toMatchObject([{ count: 5, serverCount: 5 }])
    appQueryClient.clear()
  })

  it('sends each edit once when two syncs start together', async () => {
    server.mockReturnValue({ status: 200, data: {} })
    await queuePatch(1)
    setup()
    act(() => screen.getByText('sync').click())

    await settle(1)
  })

  it('tells the user when the server refuses, and keeps the edits', async () => {
    server.mockReturnValue({ status: 403 })
    await queuePatch(1)
    setup()

    await settle(1)

    expect(screen.getByText('forbidden')).toBeInTheDocument()
  })

  it('does not even try as a read-only user', async () => {
    await queuePatch(1)
    setup(false)

    expect(await screen.findByText('forbidden')).toBeInTheDocument()
    await settle(0)
    expect(await db.pendingOps.count()).toBe(1)
  })

  it('removes an invalid edit, says so, and carries on with the rest', async () => {
    server.mockReturnValueOnce({ status: 400 }).mockReturnValue({ status: 200, data: {} })
    await queuePatch(1)
    await queuePatch(2)
    setup()

    await settle(2)

    expect(await db.pendingOps.count()).toBe(0)
    expect(screen.getByText('rejected 1')).toBeInTheDocument()
  })

  it('sends an answer for a need that was added offline to its real ID', async () => {
    server.mockImplementation((c) => ({ status: 200, data: c.method === 'post' ? { id: 77 } : {} }))
    const common = { productId: -5, entryId: null }
    await db.pendingOps.add({
      ...common, type: 'CREATE_PRODUCT', tempId: -5, createdAt: 1,
      payload: { name: 'Glasses', category: 'OTHER', unit: 'PIECES', targetQuantity: 0, tracking: 'CHECK' },
    })
    await db.pendingOps.add({ ...common, type: 'ANSWER_PRODUCT', tempId: null, createdAt: 2, payload: { answer: 'HAVE' } })
    setup()

    await settle(2)

    const [config] = server.mock.calls[1]
    expect(`${config.method} ${config.url} ${config.data}`).toBe('put /products/77/answer {"answer":"HAVE"}')
    expect(await db.pendingOps.count()).toBe(0)
  })
})
