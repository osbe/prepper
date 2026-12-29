import type { Place } from '../../types'
import { sameName } from '../../offline/applyPlaceOps'

export const findPlace = (places: Place[], name: string | null) =>
  name === null ? undefined : places.find((p) => sameName(p.name, name))

/** "Box 1, Basement" for something in a box. */
export function placeLabel(places: Place[], name: string): string {
  const inside = findPlace(places, name)?.inside
  return inside ? `${name}, ${inside}` : name
}
