import { describe, expect, it } from 'vitest'
import { EachDid } from './each-did.ts'
import { course, hourly } from './ferry.ts'

const NOTHING = course(0)

const by = (person = NOTHING, agent = NOTHING) => ({ person, agent, pipeline: NOTHING })

// docs/specs/006-counting/changes.md, "When it is a change"
describe('how often each visitor did something', () => {
  it('is by who came in the hours in which it came', () => {
    expect(EachDid.of(by(hourly(90, 0, 6)), hourly(2, 40, 1), 1)).toBe(32)
    expect(EachDid.of(by(hourly(3, 0, 6)), hourly(4, 0, 9), 1)).toBe(1)
  })

  it('is by all of one visitor where hardly anybody came', () => {
    expect(EachDid.of(by(hourly(30, 0)), hourly(0, 1), 1)).toBe(30)
    expect(EachDid.of(by({ ...NOTHING, hours: [] }), hourly(3), 1)).toBe(1)
    expect(EachDid.of(by(hourly(8)), { ...NOTHING, hours: [] }, 1)).toBe(8)
  })

  it('is by the day where more than one of those is asked for', () => {
    expect(EachDid.of(by(course(0, 40, 0, 20)), course(5, 9, 1), 7)).toBe(10)
  })

  it('is one where nobody counts who came, and of what agents do', () => {
    expect(EachDid.of(by(hourly(90)), null, 1)).toBe(1)
    expect(EachDid.of(by(hourly(90), hourly(1)), hourly(2), 1)).toBe(1)
  })
})
