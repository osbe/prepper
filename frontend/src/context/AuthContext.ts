import { createContext } from 'react'
import type { CurrentUser } from '../api/auth'

export interface AuthContextValue {
  user: CurrentUser | null
  logout: (options?: { everywhere: boolean }) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
