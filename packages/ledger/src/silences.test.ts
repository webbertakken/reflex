import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** A project of which `api` and `jobs` are there to stay. */
const harbour = () => {
  const ledger = Ledger.open(memory(), { atHome: true })
  ledger.publish('{"users":"visits"}', now)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing was published')
  const { logs } = kept
  logs.sources.tell({ lasting: ['api', 'jobs'], folders: [], editor: 'zed' })
  const writes = (from: string, ...ago: readonly number[]): void =>
    logs.add(
      ago.map((before) => ({ at: now - before, level: 'info', from, line: 'moored' })),
      now,
    )
  return { logs, writes, still: () => logs.still(now) }
}

/** From one time ago to another, with a line after each such while. */
const each = (every: number, from: number, to = 0): readonly number[] =>
  Array.from({ length: Math.floor((from - to) / every) + 1 }, (_, nth) => from - nth * every)

describe('whether a project still writes', () => {
  it('knows when each lasting source wrote its last line, and none of a passing one', () => {
    const { writes, still } = harbour()
    writes('api', HOUR, 5 * MINUTE, 3 * HOUR)
    writes('test-1', MINUTE)

    expect(still().lasting).toEqual([
      { name: 'api', last: now - 5 * MINUTE, longest: null },
      { name: 'jobs', last: null, longest: null },
    ])
  })

  it('keeps the last moment when an older line comes after it', () => {
    const { writes, still } = harbour()
    writes('api', MINUTE)
    writes('api', DAY)

    expect(still().lasting[0]?.last).toBe(now - MINUTE)
  })

  it('says how long a source may have been silent at most, once it was silent 20 times', () => {
    const { writes, still } = harbour()
    writes('api', ...each(HOUR, 30 * HOUR, 6 * HOUR), HOUR)
    writes('jobs', ...each(HOUR, 20 * HOUR, HOUR))

    // Five hours lie between its quarters, and a line may stand at the start of one and at the end of the other.
    const [api, jobs] = still().lasting
    expect(api?.longest).toBe(5 * HOUR + 15 * MINUTE)
    expect(jobs?.longest).toBeNull()
  })

  it('says the same of all of them together, passing ones as well', () => {
    const { writes, still } = harbour()
    writes('api', ...each(2 * HOUR, 60 * HOUR))
    writes('test-1', ...each(2 * HOUR, 59 * HOUR))

    expect(still().longest).toBe(HOUR + 15 * MINUTE)
    expect(still().lasting[0]?.longest).toBe(2 * HOUR + 15 * MINUTE)
  })

  it('goes by the last seven days alone', () => {
    const { writes, still } = harbour()
    writes('api', 9 * DAY, ...each(HOUR, 2 * DAY))

    expect(still().longest).toBe(HOUR + 15 * MINUTE)
  })

  it('knows nothing of a project that wrote nothing', () => {
    const { logs, still } = harbour()

    expect(still()).toEqual({
      longest: null,
      lasting: ['api', 'jobs'].map((name) => ({ name, last: null, longest: null })),
    })
    const time = { since: now - DAY, stretch: HOUR, many: 24 }
    const all = { levels: [], from: [], notFrom: [] }
    expect(logs.counted(all, time, now).lastLine).toBeNull()
  })
})
