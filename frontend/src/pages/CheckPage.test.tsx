import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import client from '../api/client'
import i18n from '../i18n'
import { AuthContext } from '../context/AuthContext'
import { BackendStatusContext } from '../context/BackendStatusContext'
import { localDate } from '../localDate'
import { db } from '../offline/db'
import type { StockEntry } from '../types'
import CheckPage from './CheckPage'

let items: StockEntry[]
let isDown: boolean
const writes: string[] = []

client.defaults.adapter = async (config) => {
  const reply = (status: number, data: unknown = null) => {
    const response = { status, data, statusText: '', headers: {}, config }
    if (status >= 400) throw new AxiosError(`HTTP ${status}`, 'ERR', config, null, response)
    return response
  }
  if (isDown) return reply(503)
  const url = config.url!
  if (config.method !== 'get') {
    writes.push(`${url} ${config.data}`)
    const id = Number(url.split('/')[2])
    const body = JSON.parse(config.data as string)
    items = items.map((i) => (i.id !== id ? i : url.endsWith('/check')
      ? { ...i, checkedOn: body.checkedOn } : { ...i, count: i.count! + body.change }))
    return reply(200, {})
  }
  if (url === '/products') return reply(200, [{ id: 1, name: 'Vegetables', category: 'PRESERVED_FOOD', unit: 'KG' }])
  if (url === '/places') return reply(200, [{ id: 1, name: 'Basement' }, { id: 2, name: 'Box 1', inside: 'Basement' }])
  if (url === '/household') return reply(200, { people: 2, days: 7, checkEveryMonths: 6 })
  return reply(200, url === '/products/1/stock' ? items : [])
}

function setup({ canWrite = true, isOffline = false } = {}) {
  const auth = { user: { username: 'test', roles: [], canWrite }, logout: async () => {} }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendStatusContext.Provider value={isOffline}>
        <AuthContext.Provider value={auth}><MemoryRouter><CheckPage /></MemoryRouter></AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
}

const item = (name: string) => screen.findByRole('group', { name })
const click = (scope: HTMLElement, name: string) => fireEvent.click(within(scope).getByRole('button', { name }))

beforeEach(async () => {
  await i18n.changeLanguage('en')
  await db.pendingOps.clear()
  isDown = false
  writes.length = 0
  const base = { productId: 1, quantity: 0.4, count: 6, expiryDate: '2030-01-01', expiryStatus: null }
  items = [
    { ...base, id: 1, subType: 'Corn', location: 'Box 1' },
    { ...base, id: 2, subType: 'Peas', location: 'Box 1', checkedOn: '2026-01-01' },
    { ...base, id: 3, subType: 'Rice', location: null },
  ] as StockEntry[]
})

describe('CheckPage', () => {
  it('goes from the first tap to a finished round', async () => {
    setup()
    expect(await screen.findByText('0 of 3 items checked')).toBeInTheDocument()

    click(await item('Rice'), 'Other count')
    click(await item('Rice'), 'Fewer')
    click(await item('Rice'), 'Save')
    expect(await screen.findByText('1 of 3 items checked')).toBeInTheDocument()
    expect(writes[0]).toContain('/stock/3/count-changes {"change":-1,')

    click(screen.getByRole('region', { name: 'Box 1' }), 'All still here')
    expect(await screen.findByText(/Everything is checked/)).toBeInTheDocument()
    expect(items.map((i) => i.checkedOn)).toEqual(Array(3).fill(localDate()))
    expect(screen.queryByText('Corn')).not.toBeInTheDocument()
  })

  it('does not mark an item as checked when the new count could not be saved', async () => {
    setup()
    const rice = await item('Rice')
    click(rice, 'Other count')
    click(rice, 'More')
    items = items.filter((i) => i.id !== 3)
    const adapter = client.defaults.adapter
    client.defaults.adapter = async (config) => {
      if (config.method === 'get') return (adapter as (c: typeof config) => Promise<never>)(config)
      throw new AxiosError('HTTP 404', 'ERR', config, null, { status: 404, data: null, statusText: '', headers: {}, config })
    }
    click(rice, 'Save')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(await db.pendingOps.count()).toBe(0)
    client.defaults.adapter = adapter
  })

  it('queues checks when the server cannot be reached', async () => {
    setup()
    const corn = await item('Corn')
    isDown = true
    click(corn, 'Still here')
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Corn' })).getByText(/Checked/)).toBeInTheDocument())
    expect((await db.pendingOps.toArray()).map((op) => [op.type, op.entryId, op.payload])).toEqual([
      ['CHECK', 1, { checkedOn: localDate() }],
    ])
  })

  it('only shows how it is going to someone who can only read', async () => {
    setup({ canWrite: false })
    await item('Corn')
    expect(screen.queryByRole('button', { name: /here|count|Gone|Edit/ })).not.toBeInTheDocument()
  })
})
