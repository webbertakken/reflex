import type { Act } from '@reflex/tasks'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

// A project whose users report things, for the tests of that.

export const HOUR = 3_600_000
export const DAY = 24 * HOUR
export const now = Date.parse('2026-12-31T08:00:00Z')

export const ada = { id: 'u_81f2', name: 'Ada', kind: 'account' } as const
export const ben = { id: 'u_ben', name: 'Ben', kind: 'guest' } as const

export const JPEG = [0xff, 0xd8, 0xff, 1]
export const picture = {
  data: `data:image/jpeg;base64,${new Uint8Array(JPEG).toBase64()}`,
  source: 'captured',
}
export const after = { type: 'image/webp', bytes: new Uint8Array([1, 2]) } as const

export const agent = 'mender-1'
export const tell = 'It now stays on the day you chose.'
export const take = { does: 'take', agent } as const
export const done = { does: 'done', agent, version: '1.4.3', tell } as const
export const decline = { does: 'decline', agent, tell: 'It is as it should be.' } as const

export const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  const sentences = [{ words: "can't read [word] of undefined", owner: 'project' }]
  ledger.publish(JSON.stringify({ users: 'visits', steps: ['/start'], sentences }), now - 9 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  let nth = 0
  const send = (told: object = {}, at = now, most = Infinity) => {
    nth += 1
    const words = { id: `report-${nth}`, kind: 'bug', title: `Report ${nth}`, reporter: ada }
    return kept.takeReport(JSON.stringify({ ...words, ...told }), at, most)
  }
  const visit = (version: string, at: number) =>
    kept.take(JSON.stringify({ place: 'browser', version, by: 'person', runs: 1 }), at)
  /** An error of that sentence, which is problem 1. */
  const fail = (version: string, at: number) => {
    const errors = [{ step: '/start', words: "can't read [word] of undefined" }]
    kept.take(JSON.stringify({ place: 'browser', version, by: 'person', runs: 1, errors }), at)
  }
  const act = (number: number, does: Act, at = now, its: typeof after | null = null) =>
    kept.reports.act(number, { act: does, picture: its }, at)
  const star = (
    number: number,
    given: number,
    words: string | null = null,
    at = now,
    of: string = ada.id,
  ) => kept.reports.star(number, JSON.stringify({ of, given, words }), at)
  const seen = (of: string = ada.id) => kept.reportsOf(of, 'mona/harbour')
  const stands = (number: number) => kept.report(number)?.report.stands

  /** Has an agent end it. */
  const end = (number: number, at = now, does: Act = done) => {
    kept.reports.decide(number, 'repair', at)
    act(number, take, at)
    return act(number, does, at)
  }
  return {
    ...kept,
    actOnProblem: (does: Act, at: number) => kept.act(1, does, at),
    sql,
    ledger,
    send,
    visit,
    fail,
    act,
    star,
    seen,
    stands,
    end,
  }
}
