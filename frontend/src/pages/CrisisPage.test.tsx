import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import client from '../api/client'
import i18n from '../i18n'
import { queryClient } from '../queryClient'
import { AuthContext } from '../context/AuthContext'
import { BackendStatusContext } from '../context/BackendStatusContext'
import { db } from '../offline/db'
import { restoreQueryCache, saveQueryCache } from '../offline/queryPersister'
import CrisisPage from './CrisisPage'

client.defaults.adapter = async (config) => {
  throw new AxiosError('HTTP 503', 'ERR', config, null, { status: 503, data: null, statusText: '', headers: {}, config })
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

it('shows what there is and where from a copy that is a month old, without a server', async () => {
  queryClient.setQueryData(['household'], { people: 2, days: 7 })
  queryClient.setQueryData(['places'], [{ id: 1, name: 'Basement' }, { id: 2, name: 'Box 1', inside: 'Basement' }])
  queryClient.setQueryData(['products', null], [
    { id: 1, name: 'Water', category: 'WATER', area: 'WATER', tracking: 'AMOUNT', unit: 'LITERS', targetQuantity: 70, currentStock: 30 },
    { id: 2, name: 'Torch', category: 'OTHER', area: 'LIGHT', tracking: 'CHECK', answer: 'HAVE', unit: 'PIECES', targetQuantity: 0, location: 'box 1' },
  ])
  queryClient.setQueryData(['products', 1, 'stock'], [
    { id: 9, productId: 1, quantity: 10, count: 3, subType: 'Can', expiryDate: '2099-01-01', location: null, expiryStatus: null },
  ])
  queryClient.setQueryData(['products', 2, 'stock'], [])
  await saveQueryCache()
  await db.queryCache.update('tq', { savedAt: Date.now() - 31 * 24 * 60 * 60 * 1000 })
  queryClient.clear()
  await restoreQueryCache()

  const auth = { user: { username: 'test', roles: [], canWrite: true }, logout: async () => {} }
  render(
    <QueryClientProvider client={queryClient}>
      <BackendStatusContext.Provider value>
        <AuthContext.Provider value={auth}><MemoryRouter><CrisisPage /></MemoryRouter></AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )

  const light = within(await screen.findByRole('region', { name: /^Light/ }))
  expect(light.getByText('Torch')).toBeInTheDocument()
  expect(light.getByText('box 1, Basement')).toBeInTheDocument()
  const water = within(screen.getByRole('region', { name: 'Water' }))
  expect(water.getByText('Lasts about 3 days.')).toBeInTheDocument()
  expect(water.getByText(/3 × 10 L/)).toBeInTheDocument()
  expect(water.getByText('Place not set')).toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
