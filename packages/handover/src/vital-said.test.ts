import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { clock, course, event, sent, thereWith, today, type ThereGiven } from './ferry.ts'
import { Happenings } from './happenings.ts'
import { VitalSaid } from './vital-said.ts'
import { Wording } from './wording.ts'

const vitalOf = (there: ThereGiven) =>
  VitalSaid.of(Happenings.of('ferry', thereWith(there), 7, clock))

const saysOf = (there: ThereGiven) => Wording.text(vitalOf(there)?.says ?? [])

const named = (group: Partial<EventNames['groups'][number]>): EventNames => ({
  names: [{ events: [sent.event], name: 'Files sent', means: 'A file was sent.' }],
  groups: [{ name: 'Sending', means: 'Does it arrive?', holds: ['Files sent'], ...group }],
})

const daily = [event(sent.event, course(6))]

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('what a project is there for, in one sentence', () => {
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

  it('is who came to a site, whatever else its makers ask first', () => {
    const tool = named({ called: ['file', 'files'] })

    expect(saysOf({ daily, names: tool, visits: course(10) })).toMatch(
      /^70 visits in 7 days, 8 % more/,
    )
    expect(saysOf({ daily, names: tool, visits: course(0) })).toMatch(/^42 files/)
    expect(vitalOf({ daily, names: tool, visits: course(10) })?.title).toBe('Visits')
  })

  it('is the group of its makers that says who came, where there is one', () => {
    const visitors = named({ name: 'All Visitors' })

    expect(saysOf({ daily, names: visitors, visits: course(10) })).toMatch(/^42 visitors in 7 days/)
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
})
