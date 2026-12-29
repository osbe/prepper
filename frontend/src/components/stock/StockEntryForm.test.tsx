import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { NO_EXPIRY_DATE } from '../../types'
import StockEntryForm from './StockEntryForm'

const onSubmit = vi.fn()

function setup(expiryDate?: string) {
  render(
    <StockEntryForm
      unit="KG"
      onSubmit={onSubmit}
      mode={expiryDate ? 'edit' : 'add'}
      initialValues={expiryDate ? { quantity: 1, expiryDate } : undefined}
    />,
  )
}

const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => fireEvent.click(screen.getByRole('button', { name: /^(Add stock|Save)$/ }))
const savedDate = () => (onSubmit.mock.calls[0][0] as { expiryDate: string }).expiryDate

beforeEach(async () => {
  onSubmit.mockClear()
  await i18n.changeLanguage('en')
})

describe('StockEntryForm date', () => {
  it('does not save without a date', () => {
    setup()
    save()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('does not save with only a year', () => {
    setup()
    choose('Year', '2028')
    save()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('takes month and year as the end of that month', () => {
    setup()
    choose('Year', '2028')
    choose('Month', '2')
    save()
    expect(savedDate()).toBe('2028-02-29')
  })

  it('saves an item without a date when the user says so', () => {
    setup()
    fireEvent.click(screen.getByLabelText('Has no date'))
    save()
    expect(savedDate()).toBe(NO_EXPIRY_DATE)
  })

  it.each(['2020-05-17', '2029-12-03', NO_EXPIRY_DATE])('keeps %s when editing something else', (date) => {
    setup(date)
    save()
    expect(savedDate()).toBe(date)
  })
})
