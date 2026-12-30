import type { EventNames, TimingOfEvents } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { Happenings } from './happenings.ts'
import { HowFast } from './how-fast.ts'

const BOUNDS = [100, 200, 400, 800]

const timing = (name: string, its: Partial<TimingOfEvents> = {}): TimingOfEvents => ({
  name,
  means: `${name}, told.`,
  unit: 'ms',
  ranges: BOUNDS.map((upTo) => ({ events: [[name, 'in', `${upTo}`]], upTo })),
  good: 200,
  poor: 400,
  ...its,
})

/** All of it fell into the range that ends here. */
const fell = (name: string, upTo: number, count = 50) =>
  ferry.event([name, 'in', `${upTo}`], ferry.course(count))

const fastOf = (
  daily: ReturnType<typeof fell>[],
  timings: readonly TimingOfEvents[],
  since = ferry.today - 2,
) => {
  const names: EventNames = { names: [], groups: [], timings }
  const there = ferry.thereWith({ daily, names, since })
  return HowFast.of(Happenings.of('ferry', there, 7, Clock.at(ferry.now, 'UTC')))
}

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('how fast a project is', () => {
  it('is a place between good and poor for each timing, and a word', () => {
    const fast = fastOf(
      [fell('door', 100), fell('lift', 400), fell('crane', 800)],
      [timing('door'), timing('lift'), timing('crane')],
    )

    expect(fast?.first.map(({ name, now, rating }) => [name, now, rating])).toEqual([
      ['crane', '700 ms', 'poor'],
      ['lift', '350 ms', 'could be better'],
      ['door', '100 ms', 'good'],
    ])
    expect(fast?.first.map(({ place }) => place.toFixed(3))).toEqual(['0.917', '0.583', '0.167'])
    expect(fast?.first[0]).toMatchObject({
      means: 'crane, told.',
      was: null,
      verdict: null,
      bounds: ['200 ms', '400 ms'],
    })
  })

  it('stays on the scale however slow it is', () => {
    const slow = timing('crane', { good: 10, poor: 20 })

    expect(fastOf([fell('crane', 800)], [slow])?.first[0]?.place).toBe(1)
  })

  it('has no place for what nobody calls good or poor', () => {
    const { good: _, ...open } = timing('door')
    const { poor: __, ...endless } = timing('lift')

    expect(
      fastOf(
        [fell('door', 100), fell('lift', 100), fell('crane', 100)],
        [open, endless, timing('crane', { good: 200, poor: 200 })],
      ),
    ).toBeNull()
  })

  it('names what came too rarely to tell, and what has no room', () => {
    const names = Array.from({ length: 10 }, (_, nth) => `door ${nth}`)
    const all = names.map((name) => timing(name))

    expect(fastOf([fell('door 0', 100, 1)], all)).toEqual({
      first: [],
      others: [],
      few: ['door 0'],
    })
    const many = fastOf(
      names.map((name) => fell(name, 100)),
      all,
    )
    expect(many?.first).toHaveLength(8)
    expect(many?.others).toHaveLength(2)
    expect(fastOf([], all)).toBeNull()
  })
})
