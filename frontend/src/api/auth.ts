import client, { LOGIN_URL } from './client'

export interface CurrentUser {
  username: string
  roles: string[]
  canWrite: boolean
}

export const getMe = () => client.get<CurrentUser>('/me').then((r) => r.data)

/** The server answers with an HttpOnly session cookie; the password is not kept anywhere. */
export const login = (username: string, password: string) =>
  client.post(LOGIN_URL, new URLSearchParams({ j_username: username, j_password: password }))

export const logout = () => client.post('/logout')
