import { useContext } from 'react'
import { AuthContext } from './AuthContext'
import type { AuthContextValue } from './AuthContext'

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (ctx === null) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

/** Whether to show controls for adding and removing people. */
export const useCanManage = () => useAuth().user?.canManage ?? false

/** Whether to show controls that change data. */
export const useCanWrite = () => useAuth().user?.canWrite ?? false
