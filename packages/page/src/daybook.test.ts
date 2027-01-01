import { Clock, DaybookPage, NotesOfKindPage, NoteTold, type DaybookAsked } from '@reflex/handover'
import { now, problem } from '@reflex/handover/night'
import type { DayWhole, NoteKept } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { daybookOf, notesBeside, notesOf } from './daybook.ts'

const clock = Clock.at(now, 'UTC')
const today = clock.date(now)

const note = (key: string, more: Partial<NoteKept> = {}): NoteKept => ({
  key,
  at: now - Number(key) * 60_000,
  kind: null,
  title: `Note ${key}`,
  says: 'The tram kept the day.',
  agent: 'mender-7f3a',
  about: [],
  ...more,
})

const notes = (many: number) => Array.from({ length: many }, (_, nth) => note(String(nth + 1)))

const day = (its: Partial<DayWhole> = {}): DayWhole => ({
  each: [...Array.from({ length: 13 }, () => 0), its.notes?.length ?? 0],
  notes: [],
  repairs: [],
  ...its,
})

const drawn = (
  answers: Readonly<Record<string, DayWhole | null>>,
  asked: Partial<DaybookAsked> = {},
): string =>
  daybookOf(
    DaybookPage.of(
      { project: null, date: today, view: 'read', note: null, ...asked },
      Object.entries(answers).map(([project, its]) => ({ project, day: its })),
      clock,
    ),
  ).html

const repair = (number: number, stands: 'proven' | 'failed' | 'said') => ({
  problem: problem(number),
  at: now - 3_600_000,
  stands,
})

// docs/specs/017-daybook/daybook.md, "The page of a day"
describe('a day to read', () => {
  it('has one note open among all of them, and says which', () => {
    const html = drawn({ harbour: day({ notes: notes(3) }) }, { note: 'harbour/2' })
    expect(html).toContain(`<h2>Note 2</h2>`)
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
    expect(html).toContain('rel="prev" id="to-prev"')
    expect(html).toContain('rel="next" id="to-next"')
    expect(html).toContain('aria-current="date"')
  })

  it('folds what finds no room, but for where the open note is', () => {
    const answers = Object.fromEntries(
      ['harbour', 'ferry', 'pier', 'quay', 'buoy'].map((name, nth) => [
        name,
        day({ notes: notes(9 - nth) }),
      ]),
    )
    const html = drawn(answers)
    expect(html).toContain('<summary>4 more</summary>')
    expect(html).toContain('11 notes on two other projects')
    expect(html).not.toMatch(/<details\s+open/)
    expect(drawn(answers, { note: 'harbour/8' }).match(/<details\s+open/g)).toHaveLength(1)
    expect(drawn(answers, { note: 'buoy/1' }).match(/<details\s+open/g)).toHaveLength(1)
  })

  it.each([
    ['said', 'came out at 07:40'],
    ['proven', 'is proven'],
    ['failed', 'did not hold'],
  ] as const)('sets what Reflex counted beside what the note tells: %s', (stands, says) => {
    const its = { notes: [note('1', { about: ['51', '1.4.3'] })], repairs: [repair(51, stands)] }
    const html = drawn({ harbour: day(its) })
    expect(html).toContain(`<a href="/harbour/51">Problem 51</a>: its repair ${says}.`)
    expect(html).toContain('<code>1.4.3</code>')
  })

  it('draws the words as words, whatever stands in them', () => {
    const says = 'Ask **the pier**, `yarn <b>`, https://pier.example/a?b=1&c.\n\n<script>1</script>'
    const html = drawn({ harbour: day({ notes: [note('1', { says })] }) })
    expect(html).toContain('<b>the pier</b>')
    expect(html).toContain('<code>yarn &lt;b&gt;</code>')
    expect(html).toContain('href="https://pier.example/a?b=1&amp;c"')
    expect(html).toContain('&lt;script&gt;')
  })

  it('says a short note without a name once', () => {
    const html = drawn({ harbour: day({ notes: [note('1', { title: null, says: 'So it is.' })] }) })
    expect(html).toContain('<h2>So it is</h2>')
    expect(html).not.toContain('class="says"')
  })

  it('can be written on, and a note of a person taken back, within a project', () => {
    const mine = note('1', { agent: null, kind: 'idea' })
    const html = drawn({ harbour: day({ notes: [mine] }) }, { project: 'harbour' })
    expect(html).toContain('<form method="post" action="/harbour/notes">')
    expect(html).toContain('action="/harbour/notes/1"')
    expect(html).toContain('<span class="kind">Idea: </span>')
    expect(drawn({ harbour: day({ notes: [mine] }) })).not.toContain('Write a note')
  })

  it('has its repairs where nobody wrote, and names who did not answer', () => {
    const html = drawn({ harbour: day({ repairs: [repair(51, 'proven')] }), ferry: null })
    expect(html).toContain('What came out')
    expect(html).toContain('did not answer.')
    expect(html).not.toContain('class="book"')
  })
})

describe('what is worth keeping of a day', () => {
  it('stands by its kind, beside the repairs and the projects', () => {
    const its = day({
      notes: [note('1', { kind: 'lesson', about: ['51'] }), note('2', { kind: 'left' })],
      repairs: [repair(51, 'said')],
    })
    const html = drawn({ harbour: its }, { view: 'kept' })
    expect(html).toContain('<section class="large" aria-label="Learned">')
    expect(html).toContain('<section class="mid" aria-label="Left undone">')
    expect(html).toContain('What came out')
    expect(html).toContain('All notes, by project')
    expect(html).toContain('href="/_/days/lessons"')
  })

  it('says how a note gets there where none did', () => {
    const html = drawn({ harbour: day({ notes: notes(1) }) }, { view: 'kept', project: 'harbour' })
    expect(html).toContain('<code>--kind</code>')
    expect(html).toContain('href="/harbour/days/lessons"')
    expect(drawn({ harbour: day() }, { view: 'kept' })).not.toContain('All notes, by project')
  })
})

describe('notes elsewhere', () => {
  it('stand in a list of their kind, with the way to older ones', () => {
    const page = NotesOfKindPage.of(
      { project: null, list: 'lessons' },
      [{ project: 'harbour', notes: notes(51) }],
      clock,
    )
    const html = notesOf(page).html
    expect(html.match(/<li class="note">/g)).toHaveLength(50)
    expect(html).toContain('Older ones')
    expect(html).toContain('aria-current="page"')
  })

  it('stand beside what they are about, with the way to their day', () => {
    const told = [note('1'), note('2', { title: null, says: 'So it is.' })]
    const html = notesBeside(told.map((one) => NoteTold.of('harbour', one, clock))).html
    expect(html).toContain('<h3>Note 1</h3>')
    expect(html).toContain('The tram kept the day.')
    expect(html).toContain('<h3>So it is</h3>')
    expect(html).toContain(`href="/harbour/days/${today}?note=harbour%2F1"`)
  })
})
