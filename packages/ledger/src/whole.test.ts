import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const start = Date.parse('2026-12-01T00:00:00Z')

const words = "can't load [file]"
const vocabulary = {
  users: 'visits',
  steps: ['/start', '/other'],
  sentences: [{ words, owner: 'project', repair: 'a file that is gone' }],
}
const agent = 'mender-1'
const take = { does: 'take', agent } as const

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), start - DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const visit = (now: number, version = '1.0.0', step?: string) => {
    const errors = step === undefined ? [] : [{ step, words }]
    const message = { place: 'browser', version, by: 'person', runs: 1, errors }
    expect(kept.take(JSON.stringify(message), now)).toMatchObject({ counted: true })
  }
  for (let hour = 0; hour < 5; hour++) visit(start + hour * HOUR, '1.0.0', '/start')
  return { ...kept, visit, did: (now: number) => kept.whole(1, now)?.history.map(({ did }) => did) }
}

// docs/specs/004-interface-design/pages.md, "The page of a problem"
describe('all that is known of a problem', () => {
  it('is what the first page tells of it, whether or not that has room for it', () => {
    const ledger = open()
    const now = start + 5 * HOUR
    const [onPage] = ledger.news(start, now, 1).problems.new.first

    expect(ledger.whole(1, now)).toEqual({
      problem: onPage,
      history: [],
      written: [],
      wrote: [],
      notes: [],
      whys: [],
      users: 'visits',
    })
    expect(ledger.whole(2, now)).toBeNull()
  })

  it('has where its makers show what changed between two versions, once they said so', () => {
    const ledger = open()
    const changesAt = 'https://code.example/tram/compare/{from}...{to}'
    ledger.takeNames(JSON.stringify({ names: [], changesAt }))

    expect(ledger.whole(1, start + 5 * HOUR)).toMatchObject({ changesAt })
  })

  it('has the hours of one that is only counted, and says since when it is', () => {
    const ledger = open()
    ledger.decide(1, 'only count', start + 5 * HOUR)
    ledger.decide(1, 'only count', start + 6 * HOUR)

    expect(ledger.whole(1, start + 7 * HOUR)).toMatchObject({
      problem: { onlyCounted: true, rate: { errors: 4, during: 7 * HOUR } },
      history: [{ at: start + 5 * HOUR, did: { does: 'only count' } }],
    })
    ledger.decide(1, 'undo', start + 8 * HOUR)
    expect(ledger.did(start + 9 * HOUR)).toEqual([])
  })

  it('tells when its repair was proven, and when that did not hold', () => {
    const ledger = open()
    ledger.decide(1, 'repair', start + 5 * HOUR)
    ledger.act(1, take, start + 6 * HOUR)
    const done = { does: 'done', agent, version: '1.0.1' } as const
    ledger.act(1, done, start + 7 * HOUR)
    for (let nth = 0; nth < 100; nth++) ledger.visit(start + 8 * HOUR + nth, '1.0.1')
    ledger.settle(start + 9 * HOUR)
    ledger.visit(start + 10 * HOUR, '1.0.1', '/start')

    expect(ledger.whole(1, start + 10 * HOUR)?.history).toEqual([
      { at: start + 5 * HOUR, did: { does: 'put', byItself: false } },
      { at: start + 6 * HOUR, did: take },
      { at: start + 7 * HOUR, did: done },
      { at: start + 9 * HOUR, did: { does: 'prove' } },
      { at: start + 10 * HOUR, did: { does: 'fail' } },
    ])
  })

  it('has what was asked at each of its facts, and nothing of another problem', () => {
    const ledger = open()
    ledger.visit(start, '1.0.0', '/other')
    ledger.askWhy({ problem: 2, name: 'errors' }, start)
    ledger.askWhy({ problem: 1, name: 'errors' }, start + 1)
    ledger.askWhy({ problem: 1, name: 'rate' }, start + 5 * HOUR)
    ledger.askWhy({ month: 2026 * 12 + 10, name: 'used' }, start + 5 * HOUR)

    expect(ledger.whole(1, start + 5 * HOUR)?.whys).toMatchObject([
      { fact: { problem: 1, name: 'rate' }, about: { step: '/start' } },
      { fact: { problem: 1, name: 'errors' }, value: 5, about: { step: '/start' } },
    ])
  })
})
