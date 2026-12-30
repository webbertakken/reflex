import { Course } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { ByFew } from './by-few.ts'
import { hourly } from './ferry.ts'

const of = (hours: readonly number[], came: readonly number[] | null) =>
  ByFew.of({ hours }, came && { hours: came })

// docs/specs/004-interface-design/parts.md, "By a few"
describe('what one or two did over and over', () => {
  it('is told by its busiest hour, and how many came in that', () => {
    expect(of([48, 20, 11, 90, 7], [4.5, 3, 1.5, 1.5, 0.8])).toEqual({ most: 90, visitors: 2 })
    expect(of([25, 0], [0, 0])).toEqual({ most: 25, visitors: 1 })
    expect(of([25, 90], [0, 2])).toEqual({ most: 90, visitors: 2 })
  })

  it('is not told of what as many people did as one would think, or of a few', () => {
    expect(of([48, 40, 40], [30, 20, 25])).toBeNull()
    expect(of([19, 0], [1, 1])).toBeNull()
    expect(of([20, 0], [2, 1])).toBeNull()
    // Most of it was done by others.
    expect(of([25, 90, 90], [1, 60, 60])).toBeNull()
  })

  it('is not known where nobody counts who came', () => {
    expect(of([90], null)).toBeNull()
    expect(of([90], [])).toEqual({ most: 90, visitors: 1 })
  })

  it('is taken out of a group that has enough beside it, the busiest hour of all said', () => {
    const counts = new Map([
      ['chess', 4],
      ['go', 5],
      ['poker', 6],
      ['binary', 90],
      ['sudoku', 40],
    ])
    const total = [...counts.keys()].map((game) => ['game', 'start', game] as const)
    const apart = (events: typeof total, inOrder = false) =>
      ByFew.apart(
        {
          name: 'Games',
          means: 'Which?',
          holds: [{ name: 'Games started', more: null, events }],
          total: events,
          counts: null,
          inOrder,
          isSeen: false,
          called: null,
        },
        {
          those: (some) =>
            some.map((event) => ({
              event,
              course: hourly(Number(counts.get(String(event[2])))),
              is: { name: event.join(' ') },
            })),
          now: Course.inYear,
          came: hourly(2),
          kindCalled: ([, , kind]) => (kind === 'binary' ? 'Binary' : undefined),
        },
      )

    expect(apart(total)).toMatchObject({
      total: total.slice(0, 3),
      holds: [{ events: total.slice(0, 3) }],
      byFew:
        'Without Binary and game start sudoku, 130 times: 90 of those came in one hour, from 2 visitors at most.',
    })
    expect(apart(total.slice(1))).toMatchObject({ total: total.slice(1), byFew: null })
    expect(apart(total, true)).toMatchObject({ total, byFew: null })
  })

  it('is said with what is left out', () => {
    expect(ByFew.says(['binary'], 201, { most: 90, visitors: 2 })).toBe(
      'Without binary, 201 times: 90 of those came in one hour, from 2 visitors at most.',
    )
    expect(ByFew.says(['chess', 'go'], 30, { most: 25, visitors: 1 })).toBe(
      'Without chess and go, 30 times: 25 of those came in one hour, from 1 visitor at most.',
    )
  })
})
