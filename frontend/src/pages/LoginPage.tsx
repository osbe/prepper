import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AuthRequiredError, isBackendUnreachable, TooManyAttemptsError } from '../api/client'

interface Props {
  onLogin: (username: string, password: string) => Promise<void>
}

const inputClass =
  'w-full bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-gray-900 dark:text-white focus:outline-none focus:border-green-500'
const labelClass = 'block text-sm text-gray-600 dark:text-gray-300 mb-1'

export default function LoginPage({ onLogin }: Props) {
  const { t } = useTranslation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsPending(true)
    try {
      await onLogin(username, password)
    } catch (err: unknown) {
      setError(
        err instanceof AuthRequiredError
          ? t('login.wrong_credentials')
          : err instanceof TooManyAttemptsError
            ? err.message
          : isBackendUnreachable(err)
            ? t('login.unreachable')
            : t('errors.something_went_wrong'),
      )
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4"
      >
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">{t('login.title')}</h1>
        <div>
          <label htmlFor="login-username" className={labelClass}>{t('login.username')}</label>
          <input
            id="login-username"
            autoComplete="username"
            autoCapitalize="none"
            required
            autoFocus
            className={inputClass}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="login-password" className={labelClass}>{t('login.password')}</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition-colors"
        >
          {isPending ? t('login.pending') : t('login.submit')}
        </button>
      </form>
    </div>
  )
}
