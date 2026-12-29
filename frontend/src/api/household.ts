import client, { NotFoundError } from './client'
import type { Household, ProductPayload } from '../types'

/** Null until someone has set up the household. */
export const getHousehold = () =>
  client
    .get<Household>('/household')
    .then((r) => r.data)
    .catch((e: unknown) => {
      if (e instanceof NotFoundError) return null
      throw e
    })

/** The server uses `starterNeeds` only the first time. */
export const saveHousehold = (household: Household, starterNeeds: ProductPayload[] = []) =>
  client.put<Household>('/household', { ...household, starterNeeds }).then((r) => r.data)
