import type { News } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Lane } from './lane.ts'
import { answer, clock, pulseOf } from './night.ts'

const columnsOf = (pulse: News['pulse']) =>
  Lane.of('tram', answer('tram', {}, { pulse }).news, clock).beat?.ran

// docs/specs/004-interface-design/parts.md, "The beat"
describe('the columns of a project', () => {
  it('are of what it is there for, on every page, or else of how often it ran', () => {
    const did = Array.from({ length: 24 }, (_, nth) => nth)

    expect(columnsOf(pulseOf({}, { did }))).toEqual(did)
    expect(columnsOf(pulseOf({}))).toEqual(did.map(() => 25))
  })
})
