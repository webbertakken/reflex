import type { ReportLookedAt, ReportWhole } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { clock, now } from './night.ts'
import { ReportPage } from './report-page.ts'
import { answer, asking, lookedAt, taken } from './reported-story.ts'
import { Wording } from './wording.ts'

const pageOf = (
  more: Partial<ReportWhole> = {},
  its: Partial<Omit<ReportLookedAt, 'report'>> = {},
) => ReportPage.of('mona/harbour', lookedAt(more, { newest: '1.4.3', ...its }), clock)

const task = { asks: 'report', state: 'waiting', since: now } as const
const starred = (given: number, words: string | null = null) => ({
  ...answer,
  stars: { given, words, at: now },
})

/** Its word, how it stands, and what can be chosen. */
const briefly = (more: Partial<ReportWhole>) => {
  const { word, says, choices } = pageOf(more)
  return [word, says && Wording.text(says), choices.map(({ name }) => name).join(', ')]
}

// docs/specs/016-reports/reports.md, "Its page"
describe('the page of a report', () => {
  it('says in a word where it stands, and what can be done', () => {
    const all = 'repair, answer, leave it'
    expect(briefly({})).toEqual(['Repair it?', null, all])
    expect(briefly({ kind: 'idea' })).toEqual(['Build it?', null, all])
    expect(briefly({ task })).toEqual(['Waiting', 'It waits for an agent.', 'undo'])
    expect(briefly({ task: taken })).toEqual(['In hand', expect.stringMatching(/^An agent/), ''])
    expect(briefly({ task: asking })).toEqual([
      'Answer it?',
      'An agent has it, and waits for an answer.',
      'Today, Theirs (its own pick)',
    ])
    expect(briefly({ isLeft: true })).toEqual([
      'Left',
      'A person left it as it is. Ada still reads that it was received.',
      'repair, undo',
    ])
  })

  it('goes with a problem or another report until that is ended', () => {
    const joined = { problem: 51 }
    expect(briefly({ joined })).toEqual(['Joined', 'Whoever ends that answers Ada too.', 'undo'])
    expect(briefly({ joined, stands: 'back', answers: [{ ...answer, undone: now }] })).toEqual([
      'Joined',
      'An error came in spite of its answer. Whoever repairs that tells Ada.',
      '',
    ])
    expect(briefly({ joined, stands: 'done', answers: [answer] })[0]).toBe('Answered')

    expect(pageOf({ joined }).goesWith).toEqual({ at: '/mona/harbour/51', says: 'problem 51' })
    expect(pageOf({ joined: { report: 7 } }).goesWith).toEqual({
      at: '/mona/harbour/reports/7',
      says: 'report 7',
    })
    expect([pageOf({}).canJoin, pageOf({ joined }).canJoin]).toEqual([true, false])
  })

  it('may be joined to the problem that its page met, which is offered first', () => {
    const { choices } = pageOf({}, { mayGoWith: 51 })

    expect(choices.map(({ name }) => name)).toEqual(['join', 'repair', 'answer', 'leave it'])
    expect(choices[0]).toMatchObject({
      says: 'Join it to problem 51',
      asks: { does: 'join', to: '51' },
    })
  })

  it('says how its answer was taken', () => {
    const done = { stands: 'done', answers: [answer] } as const
    expect(briefly({ ...done, stands: 'looking', answers: [{ ...answer, out: null }] })).toEqual([
      'Not out yet',
      'Ada reads the answer once 1.4.3 came out.',
      'repair',
    ])
    expect(briefly(done).slice(0, 2)).toEqual([
      'Answered',
      'Ada was told just now, and did not say yet whether that is right.',
    ])
    expect(briefly({ ...done, answers: [starred(3)] })[1]).toBe('Ada gave the answer 3 of 5 stars.')
    expect(briefly({ ...done, stands: 'declined' })[0]).toBe('Declined')
    expect(briefly({ stands: 'declined' })[1]).toBeNull()
    expect(briefly({ ...done, isSettled: true, answers: [starred(5)] })[0]).toBe('Settled')
    expect(briefly({ stands: 'back', answers: [starred(2, 'No.')] }).slice(0, 2)).toEqual([
      'Came back',
      'Ada gave the answer 2 of 5 stars.',
    ])
  })

  it('has its answers with their stars, the last one first', () => {
    const declined = { ...answer, nth: 2, version: null, hasPicture: true }
    const { answers } = pageOf({ stands: 'declined', answers: [starred(3, ' Nearly. '), declined] })

    expect(answers.map(({ says }) => Wording.text(says))).toEqual([
      'It will not be done. Ada can read it since 08:40.',
      'Done in 1.4.3. Ada can read it since 08:40.',
    ])
    expect(answers).toMatchObject([
      { stars: null, picture: { at: '/mona/harbour/reports/12/answers/2/picture' } },
      { stars: { given: 3, said: { words: 'Nearly.', by: 'Ada', at: '08:40' } }, picture: null },
    ])
    const [waiting] = pageOf({ answers: [{ ...answer, out: null }] }).answers
    expect(waiting && Wording.text(waiting.says)).toBe(
      'Done in 1.4.3. Ada can read it once 1.4.3 came out.',
    )
  })

  it('tells once what brought it back, beside what can be chosen', () => {
    const { said, answers, withoutYou } = pageOf({
      stands: 'back',
      answers: [starred(2, 'It still jumps.')],
    })

    expect(said?.words).toBe('It still jumps.')
    expect(answers[0]?.stars).toEqual({ given: 2, said: null })
    expect(withoutYou && Wording.text(withoutYou)).toBe('Ada still waits for what was asked.')
  })

  it('has all that came along, and what was done', () => {
    const page = pageOf(
      {
        details: ' I chose Saturday. ',
        version: '1.4.2',
        page: '/timetable',
        context: [['Dialog', 'Settings']],
        errors: [{ at: '2026-12-26T07:39:00Z', said: 'TypeError' }],
        picture: 'uploaded',
        reporter: { id: 'g_1', name: `  ${'Ben '.repeat(20)}`, kind: 'guest' },
      },
      {
        history: [
          { at: now, did: { does: 'put', byItself: true } },
          {
            at: now,
            did: { does: 'done', agent: 'mender-1', version: '1.4.3', tell: 'Now it does.' },
          },
          {
            at: now,
            did: { does: 'join', agent: 'mender-1', to: { report: 7 }, isNew: false },
          },
          { at: now, did: { does: 'decline', agent: 'mender-1', tell: 'It is meant so.' } },
        ],
      },
    )

    expect(page.words).toBe('I chose Saturday.')
    expect(page.along).toEqual([
      { name: 'Version', value: '1.4.2' },
      { name: 'Page', value: '/timetable' },
      { name: 'Dialog', value: 'Settings' },
    ])
    expect(page.errors).toEqual([{ at: '26 December, 07:39:00.000', said: 'TypeError' }])
    expect(page.name).toMatch(/^Ben .{36}…$/)
    expect(page.from).toContain('…, a guest, 07:40')
    expect(page.picture?.says).toMatch(/^The picture that Ben .* sent$/)
    expect(page.done.map(({ says }) => Wording.text(says))).toEqual([
      'mender-1 said that it will not be done.',
      'mender-1 joined it to report 7.',
      'mender-1 said that it is done in 1.4.3.',
      expect.any(String),
    ])
  })

  it('lets a person answer, but for while an agent has it', () => {
    expect(pageOf().answering).toEqual({ newest: '1.4.3', mostPoints: 3, isFirst: true })
    expect(pageOf({ answers: [answer] }).answering?.isFirst).toBe(false)
    expect(pageOf({ task: taken }).answering).toBeNull()
  })

  it('says why its agent gave it back, and calls whoever has no name somebody', () => {
    const givenBack = { agent: 'finder-1', why: 'No key to the quay.' }
    expect(pageOf({ task: { ...task, givenBack } }).said?.words).toBe('No key to the quay.')
    expect(pageOf({ task }).said).toBeNull()

    const nobody = { id: 'a', name: ' ', kind: 'anonymous' } as const
    expect(pageOf({ reporter: nobody }).from).toBe(
      'A bug from Somebody, who is not signed in, 07:40',
    )
  })
})
