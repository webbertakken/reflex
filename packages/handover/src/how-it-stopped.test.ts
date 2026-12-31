import type { ProblemInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { HowItStopped } from './how-it-stopped.ts'
import { clock, now, problem, rateOf, repairedIn } from './night.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

/** Versions that each came out so many hours ago. */
const versions = (...all: [hours: number, errors: number, runs: number][]) =>
  all.map(([hours, errors, runs], nth) => ({
    version: { name: `1.0.${nth}`, cameOut: now - hours * HOUR },
    errors,
    runs,
  }))

const stillComing = rateOf(15, 9 * HOUR)
const silent = rateOf(15, 9 * HOUR, 5.7 * HOUR)

const wayOf = (about: Partial<ProblemInNews>, changesAt?: string) =>
  HowItStopped.of(
    problem(51, { place: 'server', errors: 15, rate: silent, ...about }),
    clock,
    changesAt,
  )

const leadsOf = (those: ProblemInNews['versions'], changesAt?: string) =>
  wayOf({ versions: those }, changesAt)?.all[1]?.leads

const linesOf = (about: Partial<ProblemInNews>) =>
  (wayOf(about)?.all ?? []).map(({ name, is, at, says }) =>
    [name, is, ...(at === null ? [] : [at]), Wording.text(says)].join(' | '),
  )

// docs/specs/004-interface-design/parts.md, "How it stopped"
describe('how errors stopped that nobody repaired', () => {
  it('is in which version they were gone, and that nobody told of a repair', () => {
    const those = versions([9, 14, 687], [7, 1, 399], [6, 0, 183], [5, 0, 4000])

    expect(wayOf({ versions: those })?.name).toBe('How it stopped')
    expect(linesOf({ versions: those })).toEqual([
      'The last error | done | 01:58 to 02:58 | In the version that came out 01:40.',
      'Gone | done | 02:40 | No error came in the version of that moment, or in the one after it. Something that changed by then may have mended it.',
      'Not repaired | ahead | Nobody told Reflex of a repair.',
    ])
    const more = [...those, ...versions([4, 0, 10], [3, 0, 10])]
    expect(linesOf({ versions: more })[1]).toContain('or in the 3 after it.')
    expect(linesOf({ versions: versions([9, 14, 100], [6, 0, 900]) })[1]).toContain(
      'in the version of that moment. Something',
    )
  })

  it('leads to what changed in that version, where its makers say where that is', () => {
    const those = versions([9, 14, 687], [7, 1, 399], [6, 0, 183], [5, 0, 4000])
    const at = 'https://code.example/tram/compare/v{from}...v{to}'

    expect(leadsOf(those, at)).toEqual({
      says: 'See what changed by then',
      to: 'https://code.example/tram/compare/v1.0.1...v1.0.2',
    })
    expect(leadsOf(those)).toBeUndefined()
    expect(leadsOf(those.slice(0, 2), at)).toBeUndefined()
  })

  it('is that older versions may still have them', () => {
    const those = versions([9, 14, 100], [6, 0, 900])

    expect(linesOf({ versions: those, rate: stillComing })[0]).toBe(
      'The last error | done | within the last hour | In the version that came out yesterday, 23:40.',
    )
  })

  it('is that no change of the code did it, where no newer version came out', () => {
    expect(linesOf({ versions: versions([9, 15, 687]) })[1]).toBe(
      'Quiet | done | None came for 5½ hours, which is longer than chance explains. No newer version came out, so no change of the code did it.',
    )
    expect(linesOf({ versions: versions([9, 15, 687], [1, 0, 3]) })[1]).toContain(
      '1 newer version came out since, and ran too little to say whether that did it.',
    )
    expect(linesOf({ versions: [] })[0]).toBe('The last error | done | 01:58 to 02:58 | ')
  })

  it('is that the last repair did not hold, where there was one', () => {
    const task = repairedIn('1.0.0')
    const back = { standing: { state: 'back', expected: 3, came: 2 }, task } as const

    expect(linesOf({ ...back, versions: versions([9, 15, 687]) })[2]).toBe(
      'Not repaired | ahead | The last repair did not hold, and nobody told Reflex of another one.',
    )
  })

  it('is not there while they may go on, nor once somebody repaired or closed it', () => {
    expect(wayOf({ rate: stillComing, versions: versions([9, 15, 687]) })).toBeNull()
    expect(wayOf({ standing: { state: 'closed' } })).toBeNull()
  })
})
