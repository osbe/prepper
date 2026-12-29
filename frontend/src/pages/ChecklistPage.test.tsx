import 'fake-indexeddb/auto'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import client from '../api/client'
import i18n from '../i18n'
import { db } from '../offline/db'
import { AuthContext } from '../context/AuthContext'
import { BackendStatusContext } from '../context/BackendStatusContext'
import type { Household, Product, ProductPayload } from '../types'
import ChecklistPage from './ChecklistPage'

// A small server that remembers what it is told
let household: Household | null
let products: Product[]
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
  const body = config.data ? JSON.parse(config.data as string) : undefined
  if (config.method !== 'get') writes.push(`${config.method} ${url}`)

  if (url === '/household') {
    if (config.method === 'put') {
      if (!household) products.push(...(body.starterNeeds as ProductPayload[]).map((n, i) => need({ ...n, id: 100 + i })))
      household = { people: body.people, days: body.days }
    }
    return household ? reply(200, household) : reply(404)
  }
  const answered = url.match(/^\/products\/(\d+)\/answer$/)
  if (answered) products = products.map((p) => (p.id === Number(answered[1]) ? { ...p, answer: body.answer } : p))
  const moved = url.match(/^\/products\/(\d+)\/place$/)
  if (moved) products = products.map((p) => (p.id === Number(moved[1]) ? { ...p, location: body.location } : p))
  if (url === '/places' && config.method === 'get') return reply(200, [{ id: 1, name: 'Hall' }])
  return reply(200, url === '/products' ? products : url.startsWith('/stock') || url.endsWith('/stock') ? [] : {})
}

function need(overrides: Partial<Product>): Product {
  return {
    id: 1, name: 'Radio', category: 'OTHER', unit: 'PIECES', targetQuantity: 0, currentStock: 0, notes: null,
    area: 'INFORMATION', tracking: 'CHECK', answer: null, followsHousehold: false, ...overrides,
  } as Product
}

function setup({ canWrite = true, isOffline = false } = {}) {
  const auth = { user: { username: 'test', roles: [], canWrite }, logout: async () => {} }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } })
  render(
    <QueryClientProvider client={qc}>
      <BackendStatusContext.Provider value={isOffline}>
        <AuthContext.Provider value={auth}>
          <MemoryRouter><ChecklistPage /></MemoryRouter>
        </AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
}

const button = (name: string | RegExp) => screen.findByRole('button', { name })

beforeEach(async () => {
  household = { people: 2, days: 7 }
  products = [need({})]
  isDown = false
  writes.length = 0
  sessionStorage.clear()
  Element.prototype.scrollIntoView = vi.fn()
  await db.pendingOps.clear()
  await i18n.changeLanguage('en')
})

describe('ChecklistPage', () => {
  it.each([false, true])('says where a thing is kept, once one has it (server down: %s)', async (down) => {
    setup()
    fireEvent.click(await button(/^Information/))
    expect(screen.queryByRole('button', { name: /Set a place/ })).not.toBeInTheDocument()
    fireEvent.click(await button('Have it'))
    fireEvent.click(await button(/Set a place/))
    const hall = await button('Hall')
    isDown = down
    fireEvent.click(hall)
    expect(await button('Kept in: Hall')).toBeInTheDocument()
    expect((await db.pendingOps.toArray()).map((op) => [op.type, op.payload])).toEqual(
      down ? [['MOVE_PRODUCT', { location: 'Hall' }]] : [])
  })

  it('asks for the household first, and then shows a checklist with pet food', async () => {
    household = null
    products = []
    setup()

    fireEvent.change(await screen.findByLabelText('Number of people'), { target: { value: '2' } })
    fireEvent.click(await button('Create the checklist'))

    expect(await screen.findByRole('heading', { name: 'Can we manage 7 days?' })).toBeInTheDocument()
    expect(products.find((p) => p.category === 'WATER')?.targetQuantity).toBe(70)
    fireEvent.click(await button(/^Food/))
    expect(screen.getByText('Pet food')).toBeInTheDocument()
  })

  it('saves an answer and counts it', async () => {
    setup()
    expect(await screen.findByText('0 of 1 needs are covered')).toBeInTheDocument()

    fireEvent.click(await button(/^Information/))
    const answers = within(screen.getByRole('group', { name: 'Radio' }))
    fireEvent.click(answers.getByRole('button', { name: 'Have it' }))

    expect(await screen.findByText('1 of 1 needs are covered')).toBeInTheDocument()
    await waitFor(() => expect(writes).toEqual(['put /products/1/answer']))
    expect(products[0].answer).toBe('HAVE')
  })

  it('keeps an answer for later when the server cannot be reached', async () => {
    setup()
    fireEvent.click(await button(/^Information/))
    isDown = true
    fireEvent.click(await button('Missing'))

    await waitFor(async () => expect(await db.pendingOps.count()).toBe(1))
    expect((await db.pendingOps.toArray())[0]).toMatchObject({
      type: 'ANSWER_PRODUCT', productId: 1, payload: { answer: 'MISSING' },
    })
    expect(await button('Missing')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Can we manage 7 days?' })).toBeInTheDocument()
  })

  it('says what to do next', async () => {
    products.push(need({
      id: 2, name: 'Water', category: 'WATER', area: 'WATER', tracking: 'AMOUNT', unit: 'LITERS',
      targetQuantity: 70, currentStock: 10,
    }))
    setup()
    expect(await screen.findByText('60 L missing')).toBeInTheDocument()

    fireEvent.click(await button(/Say what you have at home/))
    expect(await screen.findByRole('group', { name: 'Radio' })).toBeInTheDocument()
  })

  it('gives a read-only user no way to change anything', async () => {
    setup({ canWrite: false })
    fireEvent.click(await button(/^Information/))
    expect(screen.getByText('Not answered')).toBeInTheDocument()
    for (const name of ['Have it', 'Change', '+ Add a need', 'Edit Radio']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })
})
