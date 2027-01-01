import { Change } from '@reflex/counting'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { asleep, clock, course, event, hourly, sent, thereWith, today } from './ferry.ts'
import { Happenings } from './happenings.ts'
import type { DaysOfPage } from './stretch.ts'

/** So many things that each came once, as the pages of a large site do. */
const rare = Array.from({ length: 300 }, (_, nth) =>
  event(['plan', 'take', `kind-${nth}`], { ...hourly(1, 0), days: course(0, 1, 0).days }),
)

const often = event(['plan', 'pay'], hourly(...Array.from({ length: 48 }, () => 1), 900))

const changedIn = (daily: readonly (typeof sent)[], span: DaysOfPage) =>
  Happenings.of('ferry', thereWith({ daily }), span, clock).changed.map(({ at }) => at)

afterEach(() => {
  vi.restoreAllMocks()
})

// docs/specs/004-interface-design/pages.md, "How fast"
describe('what changed among many events', () => {
  it.each([
    [1, often, 'plan/pay'],
    [7, asleep, 'send/fail/asleep'],
  ] as const)('is the same beside all that hardly came, in %i days', (span, one, at) => {
    expect(changedIn([one, sent], span)).toEqual([at])
    expect(changedIn([...rare, one, sent], span)).toEqual([at])
  })

  it('compares only what came often enough for a change', () => {
    const byHours = vi.spyOn(Change, 'ofHours')
    const byDays = vi.spyOn(Change, 'of')

    changedIn([...rare, often, sent], 1)
    changedIn([...rare, asleep, sent], 7)

    expect(byHours.mock.calls.length).toBeLessThan(20)
    expect(byDays.mock.calls.length).toBeLessThan(20)
  })

  it('compares nothing while the time before is not known', () => {
    const byDays = vi.spyOn(Change, 'of')

    Happenings.of('ferry', thereWith({ daily: [...rare, asleep], since: today - 3 }), 7, clock)

    expect(byDays).not.toHaveBeenCalled()
  })
})
