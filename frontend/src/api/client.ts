import axios from 'axios'
import i18n from '../i18n'

export function isBackendUnreachable(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false
  if (!error.response) return true
  const status = error.response.status
  return status === 502 || status === 503 || status === 504
}

export class NotFoundError extends Error {
  constructor() {
    super(i18n.t('errors.not_found'))
    this.name = 'NotFoundError'
  }
}

export class ClientError extends Error {
  constructor(message?: string) {
    super(message ?? i18n.t('errors.client_error'))
    this.name = 'ClientError'
  }
}

/** 401: not logged in, or the session has ended. */
export class AuthRequiredError extends Error {
  constructor() {
    super(i18n.t('errors.auth_required'))
    this.name = 'AuthRequiredError'
  }
}

/** 403: logged in, but the server refuses the request. */
export class ForbiddenError extends Error {
  constructor() {
    super(i18n.t('errors.forbidden'))
    this.name = 'ForbiddenError'
  }
}

let onAuthRequired: () => void = () => {}

/** Registers what to do when the server answers 401 to any request but a login. */
export function setAuthRequiredHandler(handler: () => void) {
  onAuthRequired = handler
}

const base = document.querySelector('base')?.getAttribute('href') ?? '/'
export const LOGIN_URL = '/login'
const client = axios.create({ baseURL: `${base}api` })

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status
      if (status === 404) {
        return Promise.reject(new NotFoundError())
      }
      if (status === 401) {
        if (error.config?.url !== LOGIN_URL) onAuthRequired()
        return Promise.reject(new AuthRequiredError())
      }
      if (status === 403) {
        return Promise.reject(new ForbiddenError())
      }
      if (status === 409) {
        return Promise.reject(new ClientError(i18n.t('errors.conflict')))
      }
      // 408 and 429 say "try again later", not that the request was wrong
      if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
        return Promise.reject(new ClientError())
      }
    }
    return Promise.reject(error)
  },
)

export default client
