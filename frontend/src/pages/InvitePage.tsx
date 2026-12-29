import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { acceptInvite, findInvite, login, logout } from '../api/auth'
import { BASE_PATH, isBackendUnreachable, NotFoundError } from '../api/client'
import { loadUser, saveUser } from '../context/lastUser'
import PasswordField from '../components/ui/PasswordField'
import { errorClass, secondaryClass, submitClass } from '../components/ui/formClasses'

/** Where an invited person chooses a password. Stands outside the app, since nobody is logged in. */
export default function InvitePage() {
  const { t } = useTranslation()
  const [token] = useState(() => window.location.hash.slice(1))
  const [previous] = useState(loadUser)
  const [password, setPassword] = useState('')
  const invite = useQuery({
    queryKey: ['invite', token], queryFn: () => findInvite(token),
    enabled: token !== '', retry: false, staleTime: Infinity,
  })
  const username = invite.data?.username
  const accept = useMutation({
    mutationFn: async (name: string) => {
      await acceptInvite(token, password)
      // Whoever used this device before is not the one who opens the app now
      saveUser(null)
      await logout().catch((e: unknown) => console.warn('[invite] could not log out', e))
      // If this fails the password is set all the same, and the app asks for it
      await login(name, password).catch((e: unknown) => console.warn('[invite] could not log in', e))
      window.location.replace(BASE_PATH)
    },
  })
  const error = accept.error ?? invite.error
  const isDead = token === '' || error instanceof NotFoundError
  const message = error && (isBackendUnreachable(error) ? t('login.unreachable') : error.message)

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4">
        {isDead ? (
          <>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('invite.dead_title')}</h1>
            <p className="text-gray-700 dark:text-gray-200">{t('invite.dead')}</p>
            <a href={BASE_PATH} className={`${secondaryClass} block text-center`}>{t('invite.open_app')}</a>
          </>
        ) : username === undefined ? (
          !message ? (
            <p className="text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
          ) : (
            <>
              <p role="alert" className={errorClass}>{message}</p>
              <button className={secondaryClass} onClick={() => void invite.refetch()}>{t('invite.retry')}</button>
            </>
          )
        ) : (
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault()
            accept.mutate(username)
          }}>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('invite.title', { name: username })}</h1>
            <p className="text-gray-700 dark:text-gray-200">{t('invite.intro', { name: username })}</p>
            {previous && previous.username !== username && (
              <p className="text-gray-700 dark:text-gray-200">{t('invite.switches', { name: previous.username })}</p>
            )}
            {message && <p role="alert" className={errorClass}>{message}</p>}
            {/* Tells password managers whose password it is */}
            <input type="text" hidden readOnly autoComplete="username" value={username} />
            <PasswordField label={t('invite.password')} value={password} onChange={setPassword} isNew />
            <button type="submit" className={submitClass} disabled={accept.isPending}>{t('invite.submit')}</button>
          </form>
        )}
      </div>
    </main>
  )
}
