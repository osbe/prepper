import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getMe, login as postLogin, logout as postLogout, logoutEverywhere } from '../api/auth'
import type { CurrentUser } from '../api/auth'
import { AuthRequiredError, setAuthRequiredHandler } from '../api/client'
import LoginPage from '../pages/LoginPage'
import { turnOffPush } from '../push/push'
import { clearQueryCache } from '../offline/queryPersister'
import { AuthContext, type AuthContextValue } from './AuthContext'
import { loadUser, saveUser } from './lastUser'
import { useBackendStatus } from './useBackendStatus'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient()
  const isOffline = useBackendStatus()
  const [user, setUserState] = useState(loadUser)
  const [isChecking, setIsChecking] = useState(user === null)
  // Keeps the app mounted under the login page when a session ends, so that a
  // half-filled form is still there afterwards.
  const [showApp, setShowApp] = useState(user !== null)

  const setUser = useCallback((next: CurrentUser | null) => {
    saveUser(next)
    if (next) setShowApp(true)
    setUserState(next)
  }, [])

  useEffect(() => {
    setAuthRequiredHandler(() => setUser(null))
    return () => setAuthRequiredHandler(() => {})
  }, [setUser])

  // Ask the server who we are at startup and whenever it becomes reachable again
  useEffect(() => {
    if (isOffline) return
    let active = true
    getMe()
      .then((me) => active && setUser(me))
      .catch((e: unknown) => {
        // A 401 has already logged us out; anything else says nothing about the session
        if (!(e instanceof AuthRequiredError)) console.warn('[AuthProvider] could not check session', e)
      })
      .finally(() => active && setIsChecking(false))
    return () => {
      active = false
    }
  }, [isOffline, setUser])

  const login = async (username: string, password: string) => {
    await postLogin(username, password)
    setUser(await getMe())
    await qc.invalidateQueries()
  }

  // Edits that have not been synced are kept: they belong to the household, not the login
  const logout = useCallback<AuthContextValue['logout']>(async ({ everywhere } = { everywhere: false }) => {
    // While there still is a login to do it with. It must not keep anyone from logging out.
    await turnOffPush().catch((e: unknown) => console.warn('[AuthProvider] could not turn off reminders', e))
    if (everywhere) await logoutEverywhere()
    await postLogout()
    setShowApp(false)
    setUser(null)
    qc.clear()
    await clearQueryCache()
  }, [qc, setUser])

  const value = useMemo(() => ({ user, logout }), [user, logout])

  if (isChecking && !isOffline && !showApp) return null

  return (
    <AuthContext.Provider value={value}>
      {showApp && <div inert={user === null}>{children}</div>}
      {user === null && <LoginPage onLogin={login} />}
    </AuthContext.Provider>
  )
}
