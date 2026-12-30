import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const at = (moment: string) => Date.parse(`${moment}Z`)

const vocabulary = {
  users: 'visits',
  events: { crane: { stuck: [], load: ['ship', 'train'] } },
}

const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), at('2026-12-01T00:00'))
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  return {
    tell: (moment: string, times: number, event: readonly string[], by = 'person') =>
      expect(
        kept.take(
          JSON.stringify({ place: 'server', version: '1', by, events: [{ event, times }] }),
          at(moment),
        ),
      ).toMatchObject({ counted: true }),
    hours: (moment: string) => {
      const { from, events } = kept.project(at(moment), 0).lastHours
      return {
        from: new Date(from).toISOString().slice(0, 16),
        events: events
          .toSorted((one, other) => one.event.join(' ').localeCompare(other.event.join(' ')))
          .map(({ event, hours }) => [
            event.join(' '),
            ...hours.flatMap((count, nth) => (count > 0 ? [[nth, count]] : [])),
          ]),
        long: events.map(({ hours }) => hours.length),
      }
    },
  }
}

// docs/specs/006-counting/counting.md, "By the hour"
describe('the last 24 hours of each event', () => {
  it('are what each hour added to its day, across midnight', () => {
    const ledger = open()
    ledger.tell('2026-12-09T13:59', 50, ['crane', 'stuck'])
    ledger.tell('2026-12-09T14:00', 2, ['crane', 'stuck'])
    ledger.tell('2026-12-09T23:59', 3, ['crane', 'stuck'], 'agent')
    ledger.tell('2026-12-10T00:00', 4, ['crane', 'stuck'], 'pipeline')
    ledger.tell('2026-12-10T13:10', 5, ['crane', 'stuck'])
    ledger.tell('2026-12-10T13:20', 1, ['crane', 'stuck'])
    ledger.tell('2026-12-10T09:00', 7, ['crane', 'load', 'ship'])

    expect(ledger.hours('2026-12-10T13:30')).toEqual({
      from: '2026-12-09T14:00',
      events: [
        ['crane load ship', [19, 7]],
        ['crane stuck', [0, 2], [9, 3], [10, 4], [23, 6]],
      ],
      long: [24, 24],
    })
  })

  it('have nothing of what a test did, nor of what came before them', () => {
    const ledger = open()
    ledger.tell('2026-12-08T13:00', 9, ['crane', 'stuck'])
    ledger.tell('2026-12-10T13:00', 9, ['crane', 'stuck'], 'test')

    expect(ledger.hours('2026-12-10T13:30').events).toEqual([])
  })
})
