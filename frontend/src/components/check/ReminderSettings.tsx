import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useBackendStatus } from '../../context/useBackendStatus'
import { useCanWrite } from '../../context/useAuth'
import { useHousehold, useSaveHousehold } from '../../hooks/useHousehold'
import { getPushState, testPush, turnOffPush, turnOnPush } from '../../push/push'
import { chipClass, errorClass, inputClass, labelClass } from '../ui/formClasses'
import { DEFAULT_CHECK_EVERY_MONTHS } from './check'

const INTERVALS = [1, 3, 6, 12]
const PUSH_STATE = ['push-state']

export default function ReminderSettings() {
  const { t, i18n } = useTranslation()
  const qc = useQueryClient()
  const canWrite = useCanWrite()
  const isOffline = useBackendStatus()
  const { data: household } = useHousehold()
  const saveHousehold = useSaveHousehold()
  const { data: state } = useQuery({ queryKey: PUSH_STATE, queryFn: getPushState, staleTime: 0 })
  const toggle = useMutation({
    mutationFn: () => (state === 'on' ? turnOffPush() : turnOnPush(i18n.language)),
    onSuccess: (next) => {
      test.reset()
      qc.setQueryData(PUSH_STATE, next)
    },
  })
  const test = useMutation({ mutationFn: testPush })
  const error = saveHousehold.error ?? toggle.error ?? test.error

  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">{t('reminders.title')}</h2>
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 space-y-4">
        {household && (
          <label className={labelClass}>
            {t('reminders.interval')}
            <select
              className={inputClass} disabled={!canWrite || isOffline || saveHousehold.isPending}
              value={household.checkEveryMonths ?? DEFAULT_CHECK_EVERY_MONTHS}
              onChange={(e) =>
                saveHousehold.mutate({ household: { ...household, checkEveryMonths: Number(e.target.value) } })}
            >
              {INTERVALS.map((n) => <option key={n} value={n}>{t('reminders.months', { count: n })}</option>)}
            </select>
          </label>
        )}

        {(state === 'on' || state === 'off') && (
          <>
            <p className="text-gray-700 dark:text-gray-200">{t(`reminders.${state}`)}</p>
            <div className="flex flex-wrap gap-2">
              <button className={chipClass(state === 'off')} disabled={isOffline || toggle.isPending} onClick={() => toggle.mutate()}>
                {t(state === 'on' ? 'reminders.turn_off' : 'reminders.turn_on')}
              </button>
              {state === 'on' && (
                <button className={chipClass(false)} disabled={isOffline || test.isPending} onClick={() => test.mutate()}>
                  {t('reminders.test')}
                </button>
              )}
            </div>
            <p role="status" className="text-sm text-gray-500 dark:text-gray-400 empty:hidden">
              {/* The first time in a browser, its push service may need half a minute */}
              {toggle.isPending && state === 'off' && t('reminders.turning_on')}
              {test.isSuccess && t('reminders.test_sent')}
            </p>
          </>
        )}
        {(state === 'install' || state === 'denied' || state === 'unsupported') && (
          <p className="text-gray-700 dark:text-gray-200">{t(`reminders.${state}`)}</p>
        )}
        {isOffline && <p className="text-sm text-gray-500 dark:text-gray-400">{t('checklist.needs_server')}</p>}
        {error && <p role="alert" className={errorClass}>{error.message}</p>}
      </div>
    </section>
  )
}
