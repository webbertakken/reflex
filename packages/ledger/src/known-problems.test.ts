import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import type { Stretches } from './logs.ts'
import { memory } from './memory.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const HOUR = 3_600_000
const time: Stretches = { since: now - 24 * HOUR, stretch: HOUR, many: 25 }
const all = { levels: [], from: [], notFrom: [] }
const listed = { words: null, order: 'last', withAll: false, most: 10 } as const

const sentences = [{ words: 'no room for [ship]', owner: 'project' }]
const vocabularyWith = (known: readonly object[]) =>
  JSON.stringify({ users: 'visits', steps: ['moor', 'leave'], sentences: known })

const open = (known: readonly object[] = sentences) => {
  const ledger = Ledger.open(memory(), { atHome: true })
  ledger.publish(vocabularyWith(known), 0)
  const keptNow = () => {
    const kept = ledger.kept()
    if (kept === null) throw new Error('nothing is kept')
    return kept
  }
  return {
    ledger,
    keptNow,
    tell: (step: string, at = now) =>
      keptNow().take(
        JSON.stringify({
          place: 'server',
          version: '1.0.0',
          by: 'person',
          errors: [{ step, words: 'no room for [ship]' }],
        }),
        at,
      ),
    write: (line: string) => {
      keptNow().logs.add([{ at: now, level: 'error', from: 'api', line }], now)
    },
    problems: () =>
      keptNow()
        .logs.faults(all, time, listed, now)
        .faults.map(({ problem }) => problem?.number ?? null),
  }
}

describe('a fault with a known sentence', () => {
  it('is the problem that has that sentence, and the newest where there are more', () => {
    const { tell, write, problems, keptNow } = open()
    write('[berths] no room for Ada {"quay":7}')
    write('the tide table is gone')

    expect(problems()).toEqual([null, null])
    expect(tell('moor', now - HOUR)).toMatchObject({ counted: true })
    expect(problems()).toEqual([null, 1])
    tell('leave')
    expect(problems()).toEqual([null, 2])
    expect(keptNow().logs.faults(all, time, listed, now).faults[1]?.problem).toMatchObject({
      sentence: { words: 'no room for [ship]' },
      standing: { state: 'new' },
    })
  })

  it('has no choices of its own', () => {
    const { tell, write, keptNow } = open()
    write('no room for Ada')
    write('gone')
    tell('moor')

    expect(keptNow().logs.choose(1, 'resolve', now)).toEqual({
      refused: 'it is problem 1, which has choices of its own',
    })
    expect(keptNow().logs.choose(2, 'resolve', now)).toMatchObject({ state: 'resolved' })
    expect(keptNow().logs.choose(3, 'resolve', now)).toBeNull()
  })

  it('stands with its lines at that problem', () => {
    const { tell, write, keptNow } = open()
    write('no room for Ada')
    write('no room for Ada')
    write('gone')
    tell('moor')

    expect(keptNow().whole(1, now)?.written).toEqual([{ number: 1, all: 2, last: now }])
  })

  it('is one as soon as the sentence is known', () => {
    const { ledger, tell, write, problems } = open([])
    write('no room for Ada')
    expect(problems()).toEqual([null])

    ledger.publish(vocabularyWith(sentences), now)
    tell('moor')
    expect(problems()).toEqual([1])
  })
})
