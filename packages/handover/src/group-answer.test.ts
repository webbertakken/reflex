import type { EventNames } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { clock, course, event, sent, thereWith, today } from './ferry.ts'
import { GroupAnswer } from './group-answer.ts'
import { HappenedPage } from './happened-page.ts'
import { PageText } from './page-text.ts'

const named = (type: string, name: string) => ({
  events: [['door', type]] as const,
  name,
  means: 'It was opened.',
})

const answersTo = (
  counts: Readonly<Record<string, number>>,
  names: EventNames['names'],
  group: Partial<NonNullable<EventNames['groups']>[number]> = {},
) => {
  const daily = Object.entries(counts).map(([type, count]) => event(['door', type], course(count)))
  const holds = names.map(({ name }) => name)
  const groups = [{ name: 'Doors', means: 'Which doors open?', holds, ...group }]
  const page = HappenedPage.of('ferry', thereWith({ daily, names: { names, groups } }), 7, clock)
  return { answer: page.answers[0], text: PageText.ofHappened(page) }
}

const opened = (path: string, count: number) => event(['visit', 'page', path], course(count))

// docs/specs/004-interface-design/parts.md, "The answers"
describe('what a group says to its question', () => {
  it('is its number, and what that is made of most, without what all of them begin with', () => {
    const { answer, text } = answersTo({ north: 60, south: 30, east: 8, west: 2 }, [
      named('north', 'Doors opened: quay: north'),
      named('south', 'Doors opened: quay: south'),
      named('east', 'Doors opened: quay: east'),
      named('west', 'Doors opened: quay: west'),
    ])

    expect(answer).toMatchObject({
      question: 'Which doors open?',
      now: 700,
      counts: null,
      others: 1,
    })
    expect(answer?.most.map(({ name, says, at }) => [name, says, at])).toEqual([
      ['north', '60 %', 'door/north'],
      ['south', '30 %', 'door/south'],
      ['east', '8 %', 'door/east'],
    ])
    expect(text).toContain(`- Doors: 700, was 650, 8 % more often. Which doors open?
  - north: 60 %, 420
  - south: 30 %, 210
  - east: 8 %, 56
  - and 1 other
`)
  })

  it('names what is the only one twice by all that it is called', () => {
    const { answer } = answersTo({ north: 60, south: 30 }, [
      named('north', 'North'),
      named('south', 'South'),
    ])
    expect(answer?.most.map(({ name }) => name)).toEqual(['North', 'South'])
  })

  it('keeps a name whole that begins otherwise than the others', () => {
    const { answer } = answersTo({ north: 60, south: 30 }, [
      named('north', 'Opened · north'),
      named('south', 'Closed · south'),
    ])

    expect(answer?.most.map(({ name }) => name)).toEqual(['Opened · north', 'Closed · south'])
  })

  it('has no share of a few, nor of what is counted twice', () => {
    const few = answersTo({ north: 1, south: 0.5 }, [
      named('north', 'North'),
      named('south', 'South'),
    ])
    const twice = answersTo({ north: 60 }, [
      named('north', 'North'),
      { ...named('north', 'Any door'), events: [['door', 'north']] },
    ])

    expect(few.answer?.most.every(({ says }) => !says.endsWith('%'))).toBe(true)
    expect(twice.answer?.most.map(({ share }) => share)).toEqual([null, null])
  })

  it('says of less than a half of 100 that it is one, and never all of what is not', () => {
    const { answer } = answersTo({ north: 1000, south: 1 }, [
      named('north', 'North'),
      named('south', 'South'),
    ])

    expect(answer?.most.map(({ says }) => says)).toEqual(['99 %', '1 %'])
  })

  it('is made of those that its number counts, or has the others beside it when that is one', () => {
    const three = [named('north', 'North'), named('south', 'South'), named('shut', 'Shut')]
    const two = answersTo({ north: 60, south: 30, shut: 80 }, three, { total: ['North', 'South'] })
    const one = answersTo({ north: 60, south: 30, shut: 80 }, three, { total: ['North'] })

    expect(two.answer?.most.map(({ name, says }) => [name, says])).toEqual([
      ['North', '67 %'],
      ['South', '33 %'],
    ])
    expect(one.answer?.most.map(({ name, says }) => [name, says])).toEqual([
      ['Shut', '560'],
      ['South', '210'],
    ])
    expect(one.answer?.counts).toBe('It counts North only.')
  })

  it('is made of the kinds of its only name, where that stands for several events', () => {
    const both = {
      events: [
        ['door', 'north'],
        ['door', 'south'],
      ] as const,
      name: 'Doors opened',
      means: 'A door was opened.',
    }
    const typed = { events: [['door', 'open']] as const, name: 'Openings', means: 'It opened.' }
    const daily = ['north', 'south'].map((type, nth) =>
      event(['door', 'open', type], course(60 - 30 * nth)),
    )
    const groups = [{ name: 'Doors', means: 'Which?', holds: ['Openings'], total: ['Openings'] }]
    const page = HappenedPage.of(
      'ferry',
      thereWith({ daily, names: { names: [typed], groups } }),
      7,
      clock,
    )

    expect(page.answers[0]?.most.map(({ name, says, at }) => [name, says, at])).toEqual([
      ['north', '67 %', 'door/open/north'],
      ['south', '33 %', 'door/open/south'],
    ])
    const { answer } = answersTo({ north: 60, south: 30 }, [both])
    expect(answer?.most.map(({ name }) => name)).toEqual(['Doors opened', 'Doors opened'])
  })

  it('is said by the word that its makers have for one and for many', () => {
    const group = { called: ['guest', 'guests'] as const }
    const says = (count: number) =>
      answersTo({ north: count }, [named('north', 'North')], group).text.split('\n')[0]

    expect(says(60)).toMatch(/^# 420 guests in 7 days/)
  })

  it('is made of nothing when it is one thing alone', () => {
    const { answer } = answersTo({ north: 60 }, [named('north', 'North')])

    expect(answer).toMatchObject({ most: [], others: 0 })
  })

  it('calls a page by the words of its path, and other things without their category', () => {
    const daily = [
      opened('/tools/knots-to-metres/', 20),
      opened('/', 10),
      event(['tool', 'used', 'knots'], course(5)),
      event(['tool', 'used', 'miles'], course(4)),
    ]
    const names = { names: [], groups: [] }
    const its = HappenedPage.of('ferry', thereWith({ daily, names }), 7, clock)

    expect(its.isAsked).toBe(false)
    expect(its.answers.map(({ most }) => most.map(({ name, path }) => [name, path]))).toEqual([
      [
        ['Used knots', null],
        ['Used miles', null],
      ],
    ])
    const text = PageText.ofHappened(its)
    expect(text).toContain('## What people did\n')
    expect(text).not.toContain('- Pages opened')
    // Among other things, such as in the field, a page has its path beside its name.
    expect(its.hours).toBeNull()
    expect(HappenedPage.of('ferry', thereWith({ daily: [sent] }), 7, clock).isAsked).toBe(true)
  })

  it('is how many came to the last of its steps, each of which stands in its order', () => {
    const steps = [named('ask', 'Asked'), named('pay', 'Paid'), named('go', 'Went')]
    const { answer, text } = answersTo({ ask: 6, pay: 3, go: 2 }, steps, { inOrder: true })

    expect(answer).toMatchObject({ often: '14 of 42', now: 14, was: 13, isInOrder: true })
    expect(answer?.most.map(({ name, now, share }) => [name, now, share])).toEqual([
      ['Asked', 42, 1],
      ['Paid', 21, 0.5],
      ['Went', 14, 1 / 3],
    ])
    expect(text).toContain(`- Doors: 14 of 42, was 13 of 39, 8 % more often. Which doors open?
  - Asked: 42
  - Paid: 21
  - Went: 14`)
  })

  it('leaves out a step that was counted later than the next', () => {
    const steps = [named('ask', 'Asked'), named('pay', 'Paid'), named('go', 'Went')]
    const { answer } = answersTo({ ask: 6, pay: 0, go: 2 }, steps, { inOrder: true })

    expect(answer?.most.map(({ name }) => name)).toEqual(['Asked', 'Went'])
  })

  it('is told of steps on which somebody only began', () => {
    const steps = [named('ask', 'Asked'), named('go', 'Went')]

    expect(answersTo({ ask: 6, go: 0 }, steps, { inOrder: true }).answer).toMatchObject({
      often: '0 of 42',
      isQuiet: false,
    })
    const names = {
      names: steps,
      groups: [{ name: 'Doors', means: 'Do they go?', holds: ['Asked', 'Went'], inOrder: true }],
    }
    const daily = [event(['door', 'ask'], course(0, 6))]
    const young = HappenedPage.of('ferry', thereWith({ daily, names, since: today }), 1, clock)
    expect(GroupAnswer.thatCame(young.answers).map(({ says }) => says)).toEqual(['0 of 6'])
  })

  it('names the one kind that there is, for that is the answer', () => {
    const names = {
      names: [{ events: [['came', 'from']] as const, name: 'Came by sender', means: 'One came.' }],
      groups: [{ name: 'Senders', means: 'Who sent them?', holds: ['Came by sender'] }],
    }
    const daily = [event(['came', 'from', 'the harbour'], course(6))]
    const [answer] = HappenedPage.of('ferry', thereWith({ daily, names }), 7, clock).answers

    expect(answer?.most.map(({ name, says }) => [name, says])).toEqual([['the harbour', '100 %']])
  })
})
