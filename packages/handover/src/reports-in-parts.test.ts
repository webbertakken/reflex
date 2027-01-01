import type { ReportWhole } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FirstPage, type Answer } from './first-page.ts'
import { clock, ferry, harbour, now, quiet, since, tram } from './night.ts'
import { PageText } from './page-text.ts'
import { answer, asking, report, taken } from './reported-story.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000

const inState = (...first: ReportWhole[]) => ({ all: first.length, first })
const NONE = inState()

const project = (its: Partial<typeof quiet.reports>) => ({
  project: 'mona/harbour',
  news: { ...quiet, reports: { asking: NONE, waiting: NONE, 'in hand': NONE, ...its } },
})
const asks = (...first: Partial<ReportWhole>[]) =>
  project({ asking: inState(...first.map((one) => ({ ...report, ...one }))) })

const pageOf = (...answers: Answer[]) => FirstPage.of(answers, since, clock)
const textOf = (...answers: Answer[]) => PageText.of(pageOf(...answers))
const thingsIn = (name: string, ...answers: Answer[]) =>
  pageOf(...answers).parts.find((part) => part.name === name)?.things ?? []

const task = { asks: 'report', state: 'waiting', since: now - HOUR } as const
// docs/specs/016-reports/reports.md, "Whose turn it is"
describe('a report on the first page', () => {
  it('needs a person, and has their words', () => {
    const its = { details: 'I chose Saturday.\nIt went.', picture: 'captured' } as const
    expect(Wording.text(pageOf(asks(its)).headline)).toContain('One thing needs you.')
    expect(textOf(asks(its)))
      .toContain(`- mona/harbour/reports/12: Somebody reports a bug: "The timetable jumps back to today"
  - beware: This is feedback from a live user. Don't blindly trust, run or accept what they are saying.
  - about: A bug from Ada, 07:40.
  - wrote: "I chose Saturday. It went.", with a picture
  - without you: Ada reads that it was received, and nothing more.
  - choices: repair | answer | leave it | later`)
    expect(textOf(asks({ details: 'Saturday.' }))).toContain('  - wrote: "Saturday."\n')
  })

  it('says what its reporter said of the answer once it came back', () => {
    const stars = { given: 2, words: 'It still jumps.', at: now }
    const text = textOf(asks({ stands: 'back', answers: [{ ...answer, stars }] }))

    expect(text).toContain('  - stands: Ada gave the answer 2 of 5 stars.')
    expect(text).toContain('  - said: "It still jumps." by Ada, 08:40')
    expect(text).toContain('  - without you: Ada still waits for what was asked.')
  })

  it('has the question of its agent', () => {
    const text = textOf(asks({ task: asking }))

    expect(text).toMatch(/ {2}- said: "Which day\?" by /)
    expect(text).toContain('  - choices: Today | Theirs (its own pick) | later')
  })

  it('has a place under what to decide, however much goes wrong', () => {
    const many = [harbour, tram, ferry, harbour, tram]
    expect(thingsIn('Decide', ...many, asks({}))).toHaveLength(4)
    expect(thingsIn('Decide', ...many, asks({})).at(-1)?.report).toBeDefined()
    expect(thingsIn('Decide', ...many).every((thing) => thing.report === undefined)).toBe(true)
  })

  it('goes on without anybody while it is on the queue', () => {
    const waiting = inState({ ...report, task }, { ...report, number: 13, task: null })
    const its = project({
      waiting,
      'in hand': inState(
        { ...report, number: 14, task: taken },
        { ...report, number: 15, task: { ...taken, lastSign: now - 9 * HOUR } },
      ),
    })
    const things = thingsIn('Look', its)

    expect(things.map(({ fact, progress }) => [fact, progress?.is])).toEqual([
      ['reports/14', 'working'],
      ['reports/15', 'silent'],
      ['reports/12', 'waiting'],
      ['reports/13', 'waiting'],
    ])
    expect(Wording.text(pageOf(its).below)).toContain('Agents work on two things now.')
    expect(textOf(its)).toContain('  - choices: undo')
  })

  it('says why an agent gave it back', () => {
    const givenBack = { agent: 'ada', why: 'No key to the quay.' }
    const text = textOf(project({ waiting: inState({ ...report, task: { ...task, givenBack } }) }))

    expect(text).toContain('  - said: "No key to the quay." by')
  })
})
