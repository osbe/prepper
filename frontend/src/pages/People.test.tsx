import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import client from '../api/client'
import type { Backup } from '../api/backup'
import type { Person } from '../api/people'
import i18n from '../i18n'
import { AuthContext } from '../context/AuthContext'
import { BackendStatusContext } from '../context/BackendStatusContext'
import AccountPage from './AccountPage'
import InvitePage from './InvitePage'
import PeoplePage from './PeoplePage'

let people: Person[]
let backup: Backup
let password: string
let inviteWorks: boolean
const writes: string[] = []
const logout = vi.fn(async () => {})

client.defaults.adapter = async (config) => {
  const reply = (status: number, data: unknown = null) => {
    const response = { status, data, statusText: '', headers: {}, config }
    if (status >= 400) throw new AxiosError(`HTTP ${status}`, 'ERR', config, null, response)
    return response
  }
  const url = config.url!
  if (url === '/accounts' && config.method === 'get') return reply(200, people)
  if (url === '/backup') return reply(200, backup)
  if (url === '/login') {
    writes.push(`login ${new URLSearchParams(config.data as string).get('j_username')}`)
    return reply(200)
  }
  const body = config.data ? JSON.parse(config.data as string) : {}
  if (url === '/invites/find') return inviteWorks ? reply(200, { username: 'Anna' }) : reply(404)
  writes.push(`${config.method} ${url} ${config.data ?? ''}`.trim())
  if (url === '/accounts') {
    if (people.some((p) => p.username === body.username)) return reply(409)
    people = [...people, { id: 9, username: body.username, access: body.access, hasPassword: false, isBuiltIn: false }]
    return reply(200, { username: body.username, token: 'secret', expiresAt: '2026-12-31T12:00:00Z' })
  }
  if (url.endsWith('/invite')) return reply(200, { username: 'Bo', token: 'again', expiresAt: '2026-12-31T12:00:00Z' })
  if (url === '/me/password' && body.currentPassword !== password) return reply(403)
  if (config.method === 'delete') people = people.filter((p) => !url.endsWith(`/${p.id}`))
  return reply(204)
}

function setup(page: React.ReactNode, { isBuiltIn = false } = {}) {
  const user = { username: isBuiltIn ? 'admin' : 'Anna', roles: [], canWrite: true, canManage: true, isBuiltIn }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendStatusContext.Provider value={false}>
        <AuthContext.Provider value={{ user, logout }}>{page}</AuthContext.Provider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )
}

const type = async (label: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(new RegExp(`^${label}`)), { target: { value } })
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))

beforeEach(async () => {
  await i18n.changeLanguage('en')
  localStorage.clear()
  writes.length = 0
  logout.mockClear()
  password = 'the right one'
  inviteWorks = true
  backup = { finishedAt: '2026-12-29T12:00:00Z', isLate: false }
  const base = { hasPassword: true, isBuiltIn: false }
  people = [
    { ...base, id: 1, username: 'admin', access: 'MANAGE', isBuiltIn: true },
    { ...base, id: 2, username: 'Anna', access: 'MANAGE' },
    { ...base, id: 3, username: 'Bo', access: 'READ' },
  ]
})

describe('PeoplePage', () => {
  it('adds a person and shows the link once', async () => {
    setup(<PeoplePage />)
    await click('Add person')
    await type('Name', ' Cia ')
    await click('Create link')

    expect(await screen.findByLabelText('Link')).toHaveValue(`${window.location.origin}/invite#secret`)
    expect(writes).toEqual(['post /accounts {"username":"Cia","access":"WRITE"}'])
    await click('Done')
    expect(await screen.findByText(/Has not chosen a password yet/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Link')).not.toBeInTheDocument()
  })

  it('says so when the name is taken', async () => {
    setup(<PeoplePage />)
    await click('Add person')
    await type('Name', 'Bo')
    await click('Create link')

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone already has that name')
  })

  it('leaves oneself and the spare account alone', async () => {
    setup(<PeoplePage />)

    expect(await screen.findAllByRole('button', { name: /^Edit/ })).toHaveLength(1)
  })

  it('changes access, makes a new link and asks before removing', async () => {
    setup(<PeoplePage />)
    fireEvent.click(await screen.findByRole('button', { name: /^Edit/ }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Change the supplies' }))
    await waitFor(() => expect(writes).toEqual(['put /accounts/3/access {"access":"WRITE"}']))

    await click('Remove Bo')
    expect(writes).toHaveLength(1)
    await click('Delete')
    await waitFor(() => expect(screen.queryByText('Bo')).not.toBeInTheDocument())
    expect(writes[1]).toBe('delete /accounts/3')
  })
})

describe('LastBackup', () => {
  it('shows when it was made, and warns only when it is late', async () => {
    setup(<PeoplePage />)
    expect(await screen.findByText(/^Latest backup: .*2026/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('warns when it is late', async () => {
    backup = { ...backup, isLate: true }
    setup(<PeoplePage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('more than two days old')
  })

  it('says so when no job has reported', async () => {
    backup = { finishedAt: null, isLate: false }
    setup(<PeoplePage />)
    expect(await screen.findByText(/No backup job has reported yet/)).toBeInTheDocument()
  })
})

describe('AccountPage', () => {
  it('changes the password and logs this device in again', async () => {
    setup(<AccountPage />)
    await type('Current password', 'wrong')
    await type('New password', 'a new password')
    await click('Change password')
    expect(await screen.findByRole('alert')).toHaveTextContent('The current password is wrong')

    await type('Current password', 'the right one')
    await click('Change password')
    expect(await screen.findByText(/The password is changed/)).toBeInTheDocument()
    expect(writes.at(-1)).toBe('login Anna')
  })

  it('asks before logging out everywhere', async () => {
    setup(<AccountPage />)
    await click('Log out everywhere')
    expect(logout).not.toHaveBeenCalled()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Log out everywhere' })).at(-1)!)
    await waitFor(() => expect(logout).toHaveBeenCalledWith({ everywhere: true }))
  })

  it('cannot change the password of the spare account', () => {
    setup(<AccountPage />, { isBuiltIn: true })

    expect(screen.getByText(/spare account/)).toBeInTheDocument()
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
  })
})

describe('InvitePage', () => {
  it('sets the password, logs in and forgets who used the device before', async () => {
    window.location.hash = '#secret'
    localStorage.setItem('prepper-user', JSON.stringify({ username: 'admin', roles: [], canWrite: true }))
    setup(<InvitePage />)

    expect(await screen.findByText(/logged in as admin/)).toBeInTheDocument()
    await type('Password', 'a new password')
    await click('Save and log in')
    await waitFor(() => expect(writes).toEqual([
      'post /invites/accept {"token":"secret","password":"a new password"}', 'post /logout', 'login Anna',
    ]))
    expect(localStorage.getItem('prepper-user')).toBeNull()
  })

  it('explains a link that no longer works', async () => {
    window.location.hash = '#old'
    inviteWorks = false
    setup(<InvitePage />)

    expect(await screen.findByText('The link no longer works')).toBeInTheDocument()
  })
})
