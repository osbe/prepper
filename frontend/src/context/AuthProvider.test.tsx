import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import client from '../api/client'
import i18n from '../i18n'
import { db } from '../offline/db'
import { AuthProvider } from './AuthProvider'
import { BackendStatusContext } from './BackendStatusContext'
import { useAuth, useCanWrite } from './useAuth'

const admin = { username: 'admin', roles: ['admin', 'user'], canWrite: true }
const reader = { username: 'user', roles: ['user'], canWrite: false }

/** A tiny server: who is logged in, and whether it can be reached. */
let session: typeof admin | null
let reachable: boolean
let isBlocked: boolean

client.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
  if (!reachable) throw new AxiosError('Network Error', 'ERR_NETWORK', config)
  let status = 200
  let data: unknown = null
  if (config.url === '/login') {
    const form = new URLSearchParams(config.data as string)
    if (isBlocked) status = 429
    else if (form.get('j_password') === 'right') session = form.get('j_username') === 'admin' ? admin : reader
    else status = 401
  } else if (config.url === '/logout') {
    session = null
  } else if (session) {
    data = session
  } else {
    status = 401
  }
  const response = { status, data, statusText: '', headers: {}, config }
  if (status >= 400) throw new AxiosError(`HTTP ${status}`, 'ERR', config, null, response)
  return response
}

function App() {
  const { user, logout } = useAuth()
  const canWrite = useCanWrite()
  return (
    <>
      <p>app for {user?.username} {canWrite ? 'writing' : 'reading'}</p>
      <input aria-label="draft" />
      <button onClick={() => void logout()}>leave</button>
    </>
  )
}

const setup = (isOffline = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BackendStatusContext.Provider value={isOffline}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BackendStatusContext.Provider>
    </QueryClientProvider>,
  )

async function logIn(username: string, password: string) {
  fireEvent.change(await screen.findByLabelText('Username'), { target: { value: username } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

beforeEach(async () => {
  session = null
  reachable = true
  isBlocked = false
  localStorage.clear()
  await i18n.changeLanguage('en')
  await db.pendingOps.clear()
})

describe('AuthProvider', () => {
  it('asks for a login, and opens the app after it', async () => {
    setup()
    await logIn('admin', 'right')

    expect(await screen.findByText('app for admin writing')).toBeInTheDocument()
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  })

  it('never stores the password', async () => {
    setup()
    await logIn('admin', 'right')
    await screen.findByText(/app for/)

    expect(JSON.stringify(localStorage)).not.toContain('right')
  })

  it('says so when the password is wrong', async () => {
    setup()
    await logIn('admin', 'wrong')

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong username or password')
  })

  it('says how long to wait after too many wrong passwords', async () => {
    isBlocked = true
    setup()
    await logIn('admin', 'right')

    expect(await screen.findByRole('alert')).toHaveTextContent('Wait 15 minutes')
  })

  it('marks the read-only user as unable to write', async () => {
    setup()
    await logIn('user', 'right')

    expect(await screen.findByText('app for user reading')).toBeInTheDocument()
  })

  it('opens offline for the last known user', () => {
    localStorage.setItem('prepper-user', JSON.stringify(admin))
    reachable = false
    setup(true)

    expect(screen.getByText('app for admin writing')).toBeInTheDocument()
  })

  it('asks again when the session ends, keeping what was typed', async () => {
    session = admin
    setup()
    fireEvent.change(await screen.findByLabelText('draft'), { target: { value: 'half a form' } })

    session = null
    await client.get('/products').catch(() => {})
    await logIn('admin', 'right')

    await waitFor(() => expect(screen.queryByLabelText('Password')).not.toBeInTheDocument())
    expect(screen.getByLabelText('draft')).toHaveValue('half a form')
  })

  it('logs out, clears cached data and keeps unsynced edits', async () => {
    session = admin
    await db.queryCache.put({ id: 'tq', state: {}, savedAt: 1 })
    await db.pendingOps.add({
      type: 'DELETE', productId: 1, entryId: 1, tempId: null, payload: null, createdAt: 1,
    })
    setup()
    fireEvent.click(await screen.findByText('leave'))

    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
    expect(screen.queryByText(/app for/)).not.toBeInTheDocument()
    await waitFor(async () => expect(await db.queryCache.count()).toBe(0))
    expect(await db.pendingOps.count()).toBe(1)
  })
})
