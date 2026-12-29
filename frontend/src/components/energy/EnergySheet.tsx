import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product } from '../../types'
import { useSetEnergy } from '../../hooks/useProducts'
import { useBackendStatus } from '../../context/useBackendStatus'
import BottomSheet from '../ui/BottomSheet'
import { errorClass, inputClass, submitClass } from '../ui/formClasses'
import { guessKcal } from './foodEnergy'

/** Usual energy for many foods at once, with suggestions to look through. */
export default function EnergySheet({ needs, onClose }: { needs: Product[]; onClose: () => void }) {
  const { t } = useTranslation()
  const isOffline = useBackendStatus()
  const save = useSetEnergy()
  const [values, setValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(needs.map((n) => [n.id, String(guessKcal(n.name) ?? '')])))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const changes = needs
      .filter((need) => values[need.id] !== '')
      .map((need) => ({ need, kcalPer100: Number(values[need.id]) }))
    save.mutate(changes, { onSuccess: onClose })
  }

  return (
    <BottomSheet title={t('energy.title')} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-gray-600 dark:text-gray-300">{t('energy.intro')}</p>
        <ul className="divide-y divide-gray-200 dark:divide-gray-700">
          {needs.map((need) => (
            <li key={need.id}>
              <label className="flex items-center gap-3 py-2 text-gray-900 dark:text-white">
                <span className="flex-1 min-w-0 break-words">{need.name}</span>
                <input
                  className={`${inputClass} !w-20 text-right`} type="number" inputMode="numeric" min="0" max="900" step="1"
                  value={values[need.id]} onChange={(e) => setValues({ ...values, [need.id]: e.target.value })}
                />
                <span className="w-24 text-sm text-gray-500 dark:text-gray-400">
                  {t(need.unit === 'LITERS' ? 'energy.per_100_ml' : 'energy.per_100_g')}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('energy.source')}</p>
        {save.error && <p role="alert" className={errorClass}>{save.error.message}</p>}
        {isOffline && <p className="text-sm text-gray-500 dark:text-gray-400">{t('checklist.needs_server')}</p>}
        <button type="submit" className={submitClass} disabled={isOffline || save.isPending}>
          {t(save.isPending ? 'common.saving' : 'common.save')}
        </button>
      </form>
    </BottomSheet>
  )
}
