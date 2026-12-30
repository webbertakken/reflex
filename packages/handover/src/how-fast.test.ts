import type { EventNames, TimingOfEvents } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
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
  called: EventNames['names'] = [],
) => {
  const names: EventNames = { names: called, groups: [], timings }
  const there = ferry.thereWith({ daily, names, since: ferry.today - 2 })
  return HowFast.of(Happenings.of('ferry', there, 7, ferry.clock), names)
}

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('how fast a project is', () => {
  it('is a place between good and poor for each timing, and a word', () => {
    const fast = fastOf(
      [fell('door', 100), fell('lift', 400), fell('crane', 800)],
      [timing('door'), timing('lift'), timing('crane')],
    )

    const all = [...(fast?.first ?? []), ...(fast?.rest ?? [])]
    expect(all.map(({ name, now, rating }) => [name, now, rating])).toEqual([
      ['crane', '700 ms', 'poor'],
      ['lift', '350 ms', 'could be better'],
      ['door', '100 ms', 'good'],
    ])
    expect(all.map(({ place }) => place.toFixed(3))).toEqual(['0.917', '0.583', '0.167'])
    expect(fast?.first[0]).toMatchObject({
      means: 'crane, told.',
      was: null,
      verdict: null,
      bounds: ['200 ms', '400 ms'],
    })
  })

  it('has only what is poor or got slower before the rest, and says how the rest is', () => {
    const [door, lift] = [timing('door'), timing('lift')]
    const calm = fastOf([fell('door', 100), fell('lift', 400)], [door, lift])
    const poor = fastOf([fell('door', 100), fell('lift', 800)], [door, lift])
    const both = fastOf([fell('door', 100), fell('lift', 100)], [door, lift])

    expect(calm?.first).toEqual([])
    expect(calm?.says).toBe(
      'Nothing is poor since 24 November, and nothing got slower. One could be better, and one is good.',
    )
    expect(poor?.first.map(({ name }) => name)).toEqual(['lift'])
    expect(poor?.says).toBe('One is good.')
    expect(both?.says).toBe(
      'Nothing is poor since 24 November, and nothing got slower. Two are good.',
    )
    expect(fastOf([fell('lift', 800)], [lift])?.says).toBeNull()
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

  it('says nothing of what came too rarely to tell', () => {
    expect(fastOf([fell('door', 100, 1)], [timing('door')])).toBeNull()
    expect(fastOf([], [timing('door')])).toBeNull()
  })

  it('leaves how long something bad lasted to where that is told', () => {
    const stuck = {
      name: 'Lifts that stuck',
      events: [['lift', 'stuck']] as const,
      means: 'One stuck.',
      lasts: 'lift',
    }
    const both = [fell('door', 800), fell('lift', 800)]
    const fast = fastOf(both, [timing('door'), timing('lift')], [stuck])

    expect(fast?.first.map(({ name }) => name)).toEqual(['door'])
    // Another page calls it poor, so this one never says that nothing is.
    const calm = fastOf(
      [fell('door', 100), fell('lift', 800)],
      [timing('door'), timing('lift')],
      [stuck],
    )
    expect(calm?.says).toBe(
      'lift is poor, at 700 ms. Nothing else is poor since 24 November, and nothing got slower. One is good.',
    )
  })
})
