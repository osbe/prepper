import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { Product, StockEntry } from '../../types'
import ItemForm from './ItemForm'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}))
vi.mock('../../hooks/usePlaces', () => ({
  usePlaces: () => ({ data: [{ id: 1, name: 'Basement' }, { id: 2, name: 'Box 1', inside: 'Basement' }] }),
  useSavePlace: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false }),
}))

const needs = [
  { id: 1, name: 'Vegetables', category: 'PRESERVED_FOOD', unit: 'KG' },
  { id: 2, name: 'Water', category: 'WATER', unit: 'LITERS' },
] as Product[]
const onSubmit = vi.fn()
const base = { needs, submitLabel: 'save', onSubmit, isLoading: false, error: null }

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('ItemForm', () => {
  beforeEach(() => onSubmit.mockClear())

  it('fills in what was bought before and saves count, size, date and place', () => {
    const year = String(new Date().getFullYear() + 1)
    render(<ItemForm {...base} known={[{ productId: 1, name: 'Corn', quantity: 0.14, kcalPer100: 80 }]} />)
    fill('item_form.name', 'co')
    click('Corn')
    for (let i = 0; i < 5; i++) click('item_form.more')
    click('save')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('item_form.date_missing')

    click(year)
    click('November')
    click('Box 1, Basement')
    click('save')
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      productId: 1, subType: 'Corn', count: 6, quantity: 0.14, expiryDate: `${year}-11-30`, location: 'Box 1', kcalPer100: 80,
    }))
  })

  it('suggests a date for water', () => {
    render(<ItemForm {...base} defaults={{ needId: 2 }} />)
    fill('item_form.name', 'Can')
    fill('item_form.size', '10')
    click('save')
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      productId: 2, count: 1, quantity: 10, expiryDate: expect.stringMatching(/^20\d\d-/),
    }))
  })

  it('does not send the count of an edited item unless it was changed', () => {
    const entry = {
      id: 5, productId: 1, quantity: 0.4, count: 3, subType: 'Corn', purchasedDate: '2026-01-02',
      expiryDate: '9999-12-31', location: 'Box 1', notes: 'keep',
    } as StockEntry
    render(<ItemForm {...base} needs={[needs[0]]} entry={entry} />)
    click('save')
    expect(onSubmit).toHaveBeenLastCalledWith({
      productId: 1, subType: 'Corn', count: undefined, quantity: 0.4, purchasedDate: '2026-01-02',
      expiryDate: '9999-12-31', location: 'Box 1', notes: 'keep', kcalPer100: null,
    })
    click('item_form.fewer')
    click('save')
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ count: 2 }))
  })
})
