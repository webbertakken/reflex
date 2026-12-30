import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import {
  clock,
  course,
  event,
  hourly,
  now,
  sent,
  thereWith,
  today,
  type ThereGiven,
} from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import { Happenings, type DaysOfPage } from './happenings.ts'
import { VitalSaid } from './vital-said.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

const vitalOf = (there: ThereGiven, span: DaysOfPage = 7) =>
  VitalSaid.of(Happenings.of('ferry', thereWith(there), span, clock))

/** What stands under the first sentence of a page, and under its times. */
const pageOf = (there: ThereGiven, span: DaysOfPage) => {
  const { below, until } = HappenedPage.of('ferry', thereWith(there), span, clock)
  return [below, until].map(Wording.text)
}

const visits = (each: number) => ({ counts: 'visits' as const, course: course(each) })

/** So many hours, each with half of one or with as much as is said. */
const halves = (many: number, each = 0.5) => Array.from({ length: many }, () => each)

const saysOf = (there: ThereGiven) => Wording.text(vitalOf(there)?.says ?? [])

const named = (group: Partial<EventNames['groups'][number]>): EventNames => ({
  names: [{ events: [sent.event], name: 'Files sent', means: 'A file was sent.' }],
  groups: [{ name: 'Sending', means: 'Does it arrive?', holds: ['Files sent'], ...group }],
})

const daily = [event(sent.event, course(6))]

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('what a project is there for, in one sentence', () => {
  it('turned for the better where its makers call more of it good', () => {
    const its = named({ called: ['file', 'files'] })
    const good = { ...its, names: its.names.map((one) => ({ ...one, more: 'good' as const })) }
    const rose = [event(sent.event, course(3, 9))]

    expect(vitalOf({ daily: rose, names: good })?.judged).toBe('better')
    expect(vitalOf({ daily: rose, names: its })?.judged).toBeNull()
  })

  it('is said by the word of its makers, or else by a title, which is no noun', () => {
    const called = named({ called: ['file', 'files'] })

    expect(saysOf({ daily, names: called })).toBe(
      '42 files in 7 days, 8 % more than the 7 days before.',
    )
    expect(saysOf({ daily, names: named({}) })).toMatch(/^Sending: 42 in 7 days, 8 % more/)
    expect(saysOf({ daily, names: named({ total: ['Files sent'] }) })).toMatch(
      /^Files sent, 42 times in/,
    )
    const one = { daily: [event(sent.event, course(0, 1))], names: called, since: today }
    expect(saysOf(one)).toBe('1 file today.')
    const none = {
      daily: [event(sent.event, course(0, 1, ...course(0).days.slice(0, 20)))],
      names: called,
    }
    expect(saysOf(none)).toBe('No files in 7 days.')
  })

  it('is who came to a site, or else the group that its makers count, as the first page has it', () => {
    const names = named({ called: ['file', 'files'] })
    const people = visits(10)

    expect(saysOf({ daily, names, people })).toMatch(/^70 visits in 7 days, 8 % more/)
    expect(vitalOf({ daily, names, people })).toMatchObject({ title: 'Visits', isWhoCame: true })
    expect(saysOf({ daily, names, people: visits(0) })).toMatch(/^42 files/)
    const counts = { group: 'Sending', called: ['file', 'files'] as const }
    expect(saysOf({ daily, names, people, counts })).toMatch(/^42 files/)
    expect(saysOf({ daily, names, people, counts: { ...counts, group: 'Gone' } })).toMatch(/^42 f/)
  })

  it('has the word for who came, where a group of the makers is called so', () => {
    const vital = vitalOf({ daily, names: named({ name: 'All Visitors' }) })

    expect(vital).toMatchObject({ title: 'Visitors', noun: 'visitors', isWhoCame: true })
    expect(saysOf({ daily, names: named({ name: 'visits' }) })).toMatch(/^42 visits in 7 days/)
  })

  it('is about so many visitors in some hours, for they are told apart by the day', () => {
    const people = { counts: 'visitors' as const, course: hourly(...halves(48)) }
    const vital = vitalOf({ daily, people, since: today - 2 }, 1)

    expect(vital?.says).toEqual([
      { is: 'words', text: 'About 12 visitors in 24 hours, as many as the day before.' },
    ])
    expect(vital?.isAbout).toBe(true)
    expect(vitalOf({ daily, people })?.isAbout).toBe(false)
  })

  it('stands beside the day before though the hours of the events are not known yet', () => {
    const people = { counts: 'visits' as const, course: hourly(...halves(48, 2)) }
    const there = { daily, people, since: today - 2, hoursKeptSince: now - 2 * HOUR }

    expect(vitalOf(there, 1)?.counts).toMatchObject({ now: 48, was: 48 })
    expect(vitalOf({ ...there, people: null }, 1)?.counts.was).toBeNull()
  })

  it('says whether that is more or less than it swings, where anybody can know', () => {
    const moved = (...last: readonly number[]) =>
      vitalOf({ daily, people: { counts: 'visits', course: course(30, ...last) } }, 1)?.moved

    expect(moved(30, 30, 30)).toBe('as usual')
    expect(moved(30, 0, 200)).toBe('more')
    expect(moved(200, 200, 0)).toBe('less')
    expect(vitalOf({ daily, people: visits(1) }, 1)?.moved).toBeNull()
    expect(vitalOf({ daily, people: visits(10), since: today }, 1)?.moved).toBeNull()
  })

  it('is never a group of steps, of which each has a number of its own', () => {
    const [steps] = named({ inOrder: true }).groups
    const names: EventNames = {
      names: [...named({}).names, { events: [['link', 'open']], name: 'Links', means: 'One.' }],
      groups: [...(steps ? [steps] : []), { name: 'Reading', means: 'Who?', holds: ['Links'] }],
    }

    expect(saysOf({ daily: [...daily, event(['link', 'open'], course(3))], names })).toMatch(
      /^Reading: 21/,
    )
    expect(vitalOf({ daily, names: named({ inOrder: true }) })).toBeNull()
  })

  it('stands with when more is known, and whether somebody counts more than once', () => {
    const people = { counts: 'visitors' as const, course: hourly(...halves(48, 2)) }
    const told = { daily, people, since: today - 2, hoursKeptSince: now - 2 * HOUR }

    expect(pageOf(told, 1)).toEqual([
      'That is about as usual. About as many every hour.',
      'Visitors in each time. Whether anything else is more than usual is known from 27 November, 18:00 on. Counted until now.',
    ])
    expect(pageOf(told, 7)[1]).toMatch(
      /^Visitors in each time, each of them once a day\. Whether that/,
    )
  })
})
