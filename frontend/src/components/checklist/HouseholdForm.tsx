import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Household } from '../../types'
import { useBackendStatus } from '../../context/useBackendStatus'
import { errorClass, inputClass, labelClass, submitClass } from '../ui/formClasses'

interface Props {
  initial?: Household
  submitLabel: string
  onSubmit: (household: Household) => void
  isLoading: boolean
  error: string | null
}

export default function HouseholdForm({ initial, submitLabel, onSubmit, isLoading, error }: Props) {
  const { t } = useTranslation()
  const isOffline = useBackendStatus()
  const [people, setPeople] = useState(initial ? String(initial.people) : '')
  const [days, setDays] = useState(String(initial?.days ?? 7))

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ people: Number(people), days: Number(days) })
      }}
      className="space-y-4"
    >
      {error && <p role="alert" className={errorClass}>{error}</p>}
      <div className="grid grid-cols-2 gap-4">
        <label className={labelClass}>
          {t('checklist.people_label')}
          <input
            className={inputClass} type="number" inputMode="numeric" min="1" max="100" step="1" required
            value={people} onChange={(e) => setPeople(e.target.value)}
          />
        </label>
        <label className={labelClass}>
          {t('checklist.days_label')}
          <input
            className={inputClass} type="number" inputMode="numeric" min="1" max="365" step="1" required
            value={days} onChange={(e) => setDays(e.target.value)}
          />
        </label>
      </div>
      <button type="submit" disabled={isLoading || isOffline} className={submitClass}>
        {isLoading ? t('common.saving') : submitLabel}
      </button>
      {isOffline && <p className="text-sm text-gray-500 dark:text-gray-400">{t('checklist.needs_server')}</p>}
    </form>
  )
}
