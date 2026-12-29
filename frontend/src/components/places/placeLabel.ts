import type { Place } from '../../types'
import { sameName } from '../../offline/applyPlaceOps'

export const findPlace = (places: Place[], name: string | null) =>
  name === null ? undefined : places.find((p) => sameName(p.name, name))

/** "Box 1, Basement" for something in a box. */
export function placeLabel(places: Place[], name: string): string {
  const inside = findPlace(places, name)?.inside
  return inside ? `${name}, ${inside}` : name
}

/** Every place followed by the boxes in it. */
export function placesInOrder(places: Place[]): Place[] {
  const sorted = [...places].sort((a, b) => a.name.localeCompare(b.name, 'sv', { numeric: true }))
  return sorted
    .filter((p) => !p.inside)
    .flatMap((p) => [p, ...sorted.filter((box) => box.inside && sameName(box.inside, p.name))])
}
