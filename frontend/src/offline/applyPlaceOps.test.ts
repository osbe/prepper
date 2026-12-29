import { describe, it, expect } from 'vitest'
import type { Place } from '../types'
import { applyPlaceOps } from './applyPlaceOps'
import type { PendingOp } from './db'

const op = (type: PendingOp['type'], payload: unknown): PendingOp =>
  ({ type, productId: 1, entryId: 1, tempId: null, payload, createdAt: 0 })
const places: Place[] = [
  { id: 1, name: 'Basement', inside: null },
  { id: 2, name: 'Box 1', inside: 'Basement' },
]
const names = (list: Place[]) => list.map((p) => (p.inside ? `${p.name} in ${p.inside}` : p.name))

describe('applyPlaceOps', () => {
  it('moves a box to a new place, and gives the same result when applied again', () => {
    const ops = [op('SAVE_PLACE', { name: 'box 1', inside: 'Garage' })]
    const once = applyPlaceOps(places, ops)
    expect(names(once)).toEqual(['Basement', 'Box 1 in Garage', 'Garage'])
    expect(applyPlaceOps(once, ops)).toEqual(once)
    expect(places[1].inside).toBe('Basement')
  })

  it('knows places that queued items name', () => {
    const ops = [op('ADD', { location: 'Attic' }), op('MOVE', { location: 'attic ' }), op('MOVE', { location: null })]
    expect(names(applyPlaceOps(places, ops))).toEqual(['Basement', 'Box 1 in Basement', 'Attic'])
  })
})
