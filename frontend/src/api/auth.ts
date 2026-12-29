import client, { LOGIN_URL } from './client'

export interface CurrentUser {
  username: string
  roles: string[]
  canWrite: boolean
  // Missing in what a device remembers from before version 0.35
  canManage?: boolean
  isBuiltIn?: boolean
}

export const getMe = () => client.get<CurrentUser>('/me').then((r) => r.data)

/** The server answers with an HttpOnly session cookie; the password is not kept anywhere. */
export const login = (username: string, password: string) =>
  client.post(LOGIN_URL, new URLSearchParams({ j_username: username, j_password: password }))

export const logout = () => client.post('/logout')

/** Ends all logins of the person, also this one. */
export const changePassword = (currentPassword: string, newPassword: string) =>
  client.put('/me/password', { currentPassword, newPassword })

/** Ends all logins of the person, also this one. */
export const logoutEverywhere = () => client.post('/me/logout-everywhere')

export const findInvite = (token: string) =>
  client.post<{ username: string }>('/invites/find', { token }).then((r) => r.data)

export const acceptInvite = (token: string, password: string) => client.post('/invites/accept', { token, password })
