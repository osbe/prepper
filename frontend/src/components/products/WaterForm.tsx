import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product, ProductPayload } from '../../types'
import { useHousehold } from '../../hooks/useHousehold'
import { formatNumber } from '../stock/unitStep'

interface Props {
    initial?: Product
    onSubmit: (payload: ProductPayload) => void
    isLoading?: boolean
    error?: string | null
}

const LITERS_PER_PERSON_PER_DAY = 5
const DAYS = 7

export default function WaterForm({ initial, onSubmit, isLoading, error }: Props) {
    const { t } = useTranslation()
    const { data: household } = useHousehold()
    const personDays = household ? household.people * household.days : null

    // With a household, one sets litres per person and day. Without one, the number of people.
    const [value, setValue] = useState(() => {
        if (!initial?.targetQuantity) return personDays ? String(LITERS_PER_PERSON_PER_DAY) : ''
        return personDays
            ? formatNumber(initial.targetQuantity / personDays)
            : String(Math.round(initial.targetQuantity / (LITERS_PER_PERSON_PER_DAY * DAYS)))
    })
    const computedLiters = value ? Number(value) * (personDays ?? LITERS_PER_PERSON_PER_DAY * DAYS) : null

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        onSubmit({
            name: initial?.name || t('categories.WATER'),
            category: 'WATER',
            unit: 'LITERS',
            targetQuantity: computedLiters ?? 0,
            notes: null,
            ...(household && { followsHousehold: true }),
        })
    }

    const inputClass =
        'w-full bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:border-green-500 transition-colors'

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
                <p className="text-red-600 dark:text-red-400 text-sm bg-red-50 dark:bg-red-900/30 border border-red-300 dark:border-red-800 rounded-lg px-3 py-2">
                    {error}
                </p>
            )}

            <div>
                <label htmlFor="water-amount" className="block text-sm text-gray-500 dark:text-gray-400 mb-1">{t(household ? 'product_form.liters_per_day_label' : 'product_form.persons_label')}</label>
                <input
                    id="water-amount"
                    className={inputClass}
                    type="number"
                    min={household ? '0.5' : '1'}
                    step={household ? 'any' : '1'}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    required
                />
                {computedLiters !== null && (
                    <p className="text-gray-500 text-xs mt-1">
                        = {formatNumber(computedLiters)} {t('units.LITERS')} ({household
                            ? `${t('checklist.people', { count: household.people })}, ${t('checklist.days', { count: household.days })}`
                            : t('product_form.persons_hint', { days: DAYS, lpd: LITERS_PER_PERSON_PER_DAY })})
                    </p>
                )}
            </div>

            <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-medium py-2 rounded-lg transition-colors"
            >
                {isLoading ? t('common.saving') : t('common.save')}
            </button>
        </form>
    )
}
