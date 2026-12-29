import client from './client'
import type { Place } from '../types'

export const getPlaces = () => client.get<Place[]>('/places').then((r) => r.data)

/** Creates the place, or moves it if there is one with that name. */
export const savePlace = (name: string, inside: string | null) =>
  client.put<Place>('/places', { name, inside }).then((r) => r.data)

export const renamePlace = (id: number, name: string) =>
  client.put<Place>(`/places/${id}`, { name }).then((r) => r.data)

export const deletePlace = (id: number) => client.delete(`/places/${id}`)
