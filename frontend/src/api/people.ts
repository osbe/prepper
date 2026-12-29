import client from './client'

export const ACCESS_LEVELS = ['READ', 'WRITE', 'MANAGE'] as const
export type Access = (typeof ACCESS_LEVELS)[number]

export interface Person {
  id: number
  username: string
  access: Access
  hasPassword: boolean
  /** The spare account, which cannot be changed in the app */
  isBuiltIn: boolean
}

export interface Invite {
  username: string
  token: string
  expiresAt: string
}

export const getPeople = () => client.get<Person[]>('/accounts').then((r) => r.data)

export const addPerson = (username: string, access: Access) =>
  client.post<Invite>('/accounts', { username, access }).then((r) => r.data)

export const setAccess = (id: number, access: Access) => client.put(`/accounts/${id}/access`, { access })

export const invitePerson = (id: number) => client.post<Invite>(`/accounts/${id}/invite`).then((r) => r.data)

export const removePerson = (id: number) => client.delete(`/accounts/${id}`)
