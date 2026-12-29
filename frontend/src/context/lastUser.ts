import type { CurrentUser } from '../api/auth'

const STORAGE_KEY = 'prepper-user'

/** The last known user, so the app opens offline. The session itself is an HttpOnly cookie. */
export function loadUser(): CurrentUser | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as CurrentUser | null
  } catch {
    return null
  }
}

export function saveUser(user: CurrentUser | null) {
  if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  else localStorage.removeItem(STORAGE_KEY)
}
