import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import client from '../api/client'
import i18n from '../i18n'
import { AuthContext } from '../context/AuthContext'
import { BackendStatusContext } from '../context/BackendStatusContext'
import type { Product, StockEntry } from '../types'
import SuppliesPage from './SuppliesPage'

const needs = [
  { id: 1, name: 'Vegetables', category: 'PRESERVED_FOOD', unit: 'KG', targetQuantity: 4, currentStock: 1, tracking: 'AMOUNT' },
  { id: 2, name: 'Water', category: 'WATER', unit: 'LITERS', targetQuantity: 70, currentStock: 0, tracking: 'AMOUNT' },
  { id: 3, name: 'Radio', category: 'OTHER', unit: 'PIECES', targetQuantity: 0, currentStock: 0, tracking: 'CHECK' },
] as Product[]
let items: StockEntry[]

client.defaults.adapter = async (config) => {
  const reply = (status: number, data: unknown = null) => ({ status, data, statusText: '', headers: {}, config })
  const url = config.url!
  if (config.method === 'post' && url.endsWith('/count-changes')) {
    items = items.filter((i) => url !== `/stock/${i.id}/count-changes`)
    return reply(204)
  }
  if (config.method === 'post') {
    const item = JSON.parse(config.data as string)
    items.push({ ...item, id: 99, productId: 1, expiryStatus: item.expiryDate < '2026-06' ? 'EXPIRED' : null })
    return reply(200, items.at(-1))
  }
  if (url === '/products') return reply(200, needs)
  if (url === '/places') return reply(200, [{ id: 1, name: 'Attic' }])
  const stock = url.match(/^\/products\/(\d+)\/stock$/)
  return reply(200, stock ? items.filter((i) => i.productId === Number(stock[1])) : [])
}

function setup(canWrite = true, path = '/supplies') {
  const auth = { user: { username: 'test', roles: [], canWrite }, logout: async () => {} }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendStatusContext.Provider value={false}>
        <AuthContext.Provider value={auth}>
          <MemoryRouter initialEntries={[path]}><SuppliesPage /></MemoryRouter>
        </AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  const item = { productId: 1, quantity: 0.4, count: 1, purchasedDate: null, notes: null, location: null }
  items = [
    { ...item, id: 1, subType: 'Corn', expiryDate: '2026-01-01', expiryStatus: 'EXPIRED' },
    { ...item, id: 2, subType: 'Peas', expiryDate: '2030-01-01', expiryStatus: null, location: 'Attic' },
  ] as StockEntry[]
})

describe('SuppliesPage', () => {
  it('can undo taking the last item of a group, although the group disappears', async () => {
    setup()
    const expired = await screen.findByRole('region', { name: 'Expired' })
    fireEvent.click(within(expired).getByRole('button', { name: 'Take one Corn' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Expired' })).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('region', { name: 'Expired' })).toHaveTextContent('Corn')
  })

  it('shows empty needs by need, but not things one only has or lacks', async () => {
    setup(true, '/supplies?by=need')
    expect(await screen.findByRole('region', { name: 'Vegetables' })).toHaveTextContent('Corn')
    expect(screen.getByRole('region', { name: 'Water' })).toHaveTextContent('0 of 70 L')
    expect(screen.queryByText(/Radio/)).not.toBeInTheDocument()
  })

  it('searches by place', async () => {
    setup()
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'attic' } })
    expect(await screen.findByText('One item found')).toBeInTheDocument()
    expect(screen.getByText('Peas')).toBeInTheDocument()
    expect(screen.queryByText('Corn')).not.toBeInTheDocument()
  })

  it('has nothing to change for someone who can only read', async () => {
    setup(false)
    await screen.findByText('Corn')
    expect(screen.queryByRole('button', { name: /Take|Edit/ })).not.toBeInTheDocument()
  })
})
