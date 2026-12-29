import 'fake-indexeddb/auto'
import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import client from '../../api/client'
import i18n from '../../i18n'
import type { Product } from '../../types'
import { BackendStatusContext } from '../../context/BackendStatusContext'
import EnergySheet from './EnergySheet'

const writes: [string, Record<string, unknown>][] = []
client.defaults.adapter = async (config) => {
  writes.push([config.url!, JSON.parse(config.data as string) as Record<string, unknown>])
  return { status: 200, data: {}, statusText: '', headers: {}, config }
}

it('suggests values, and saves those that are filled in without changing anything else', async () => {
  await i18n.changeLanguage('en')
  const base = { category: 'DRY_GOODS', unit: 'KG', area: 'FOOD', tracking: 'AMOUNT', currentStock: 1, notes: 'keep', followsHousehold: true }
  const needs = [
    { ...base, id: 1, name: 'Rice', targetQuantity: 5 }, { ...base, id: 2, name: 'Oddities', targetQuantity: 1 },
    { ...base, id: 3, name: 'Fish', targetQuantity: 2 },
  ] as Product[]
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendStatusContext.Provider value={false}><EnergySheet needs={needs} onClose={onClose} /></BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
  expect(screen.getByLabelText(/^Rice/)).toHaveValue(355)
  expect(screen.getByLabelText(/^Oddities/)).toHaveValue(null)
  fireEvent.change(screen.getByLabelText(/^Fish/), { target: { value: '190' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(writes).toEqual([
    ['/products/1', { name: 'Rice', category: 'DRY_GOODS', unit: 'KG', targetQuantity: 5, notes: 'keep', area: 'FOOD', tracking: 'AMOUNT', followsHousehold: true, kcalPer100: 355 }],
    ['/products/3', expect.objectContaining({ name: 'Fish', kcalPer100: 190 })],
  ])
})
