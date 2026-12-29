import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { changePassword, login } from '../api/auth'
import { ForbiddenError } from '../api/client'
import { useAuth, useCanManage } from '../context/useAuth'
import { useBackendStatus } from '../context/useBackendStatus'
import { refreshPush } from '../push/push'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import PasswordField from '../components/ui/PasswordField'
import { errorClass, secondaryClass, submitClass } from '../components/ui/formClasses'

const cardClass = 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 space-y-4'
const headingClass = 'text-lg font-semibold text-gray-900 dark:text-white mb-3'

export default function AccountPage() {
  const { t, i18n } = useTranslation()
  const { user, logout } = useAuth()
  const canManage = useCanManage()
  const isOffline = useBackendStatus()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const username = user?.username ?? ''
  const change = useMutation({
    mutationFn: async () => {
      await changePassword(current, next)
      // The change ended this login too, and the reminders that belonged to it
      await login(username, next)
      void refreshPush(i18n.language).catch((e: unknown) => console.warn('[push] could not refresh', e))
    },
    onSuccess: () => {
      setCurrent('')
      setNext('')
    },
  })
  const leave = useMutation({ mutationFn: () => logout({ everywhere: true }) })

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('account.title')}</h1>
        <p className="text-gray-600 dark:text-gray-300">{t('nav.logged_in_as', { name: username })}</p>
        {isOffline && <p className="text-sm text-gray-500 dark:text-gray-400">{t('checklist.needs_server')}</p>}
      </div>

      {user?.isBuiltIn ? (
        <div className={cardClass}>
          <p className="text-gray-700 dark:text-gray-200">{t('account.built_in')} {canManage && t('account.built_in_manage')}</p>
        </div>
      ) : (
        <section>
          <h2 className={headingClass}>{t('account.change_password')}</h2>
          <form
            className={cardClass}
            onSubmit={(e) => {
              e.preventDefault()
              change.mutate()
            }}
          >
            {change.error && (
              <p role="alert" className={errorClass}>
                {change.error instanceof ForbiddenError ? t('account.wrong_current') : change.error.message}
              </p>
            )}
            {/* Tells password managers whose password it is */}
            <input type="text" hidden readOnly autoComplete="username" value={username} />
            <PasswordField label={t('account.current_password')} value={current} onChange={setCurrent} />
            <PasswordField label={t('account.new_password')} value={next} onChange={setNext} isNew />
            <button type="submit" className={submitClass} disabled={isOffline || change.isPending}>{t('account.change_password')}</button>
            <p role="status" className="text-gray-700 dark:text-gray-200 empty:hidden">{change.isSuccess && t('account.changed')}</p>
          </form>
        </section>
      )}

      <section>
        <h2 className={headingClass}>{t('account.devices')}</h2>
        <div className={cardClass}>
          {leave.error && <p role="alert" className={errorClass}>{leave.error.message}</p>}
          <p className="text-gray-700 dark:text-gray-200">{t('account.devices_hint')}</p>
          <button
            className={`${secondaryClass} disabled:opacity-50`} disabled={isOffline || leave.isPending}
            onClick={() => setIsLoggingOut(true)}
          >
            {t('account.log_out_everywhere')}
          </button>
        </div>
      </section>

      {isLoggingOut && (
        <ConfirmDialog
          title={t('account.log_out_everywhere')} message={t('account.log_out_everywhere_confirm')}
          confirmLabel={t('account.log_out_everywhere')} onCancel={() => setIsLoggingOut(false)}
          onConfirm={() => {
            setIsLoggingOut(false)
            leave.mutate()
          }}
        />
      )}
    </div>
  )
}
