import type { Place } from '../types'
import type { PendingOp } from './db'

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Adds and moves places as the queued changes say. An item's new place counts as well. */
export function applyPlaceOps(places: Place[], ops: PendingOp[]): Place[] {
  const result = places.map((p) => ({ ...p }))
  const findOrCreate = (name: string) => {
    let place = result.find((p) => sameName(p.name, name))
    if (!place) {
      place = { id: -(result.length + 1), name: name.trim(), inside: null }
      result.push(place)
    }
    return place
  }

  for (const op of ops) {
    if (op.type === 'SAVE_PLACE') {
      const { name, inside } = op.payload as { name: string; inside: string | null }
      findOrCreate(name).inside = inside ? findOrCreate(inside).name : null
    } else if (op.type === 'ADD' || op.type === 'UPDATE' || op.type === 'MOVE' || op.type === 'MOVE_PRODUCT') {
      const { location } = op.payload as { location?: string | null }
      if (location?.trim()) findOrCreate(location)
    }
  }
  return result
}
