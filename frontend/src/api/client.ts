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

/** 409: not possible with things as they are now, such as a name that is taken. */
export class ConflictError extends ClientError {
  constructor() {
    super(i18n.t('errors.conflict'))
    this.name = 'ConflictError'
  }
}

/** 429: too many wrong passwords from this network. */
export class TooManyAttemptsError extends Error {
  constructor() {
    super(i18n.t('errors.too_many_attempts'))
    this.name = 'TooManyAttemptsError'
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

/** Where the app is served, such as /prepper/ */
export const BASE_PATH = document.querySelector('base')?.getAttribute('href') ?? '/'
export const LOGIN_URL = '/login'
const client = axios.create({ baseURL: `${BASE_PATH}api` })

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
        return Promise.reject(new ConflictError())
      }
      if (status === 429) {
        return Promise.reject(new TooManyAttemptsError())
      }
      // 408 says "try again later", not that the request was wrong
      if (status && status >= 400 && status < 500 && status !== 408) {
        return Promise.reject(new ClientError())
      }
    }
    return Promise.reject(error)
  },
)

export default client
