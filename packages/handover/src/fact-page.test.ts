import type { FactCounted } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FactPage } from './fact-page.ts'
import { clock, factNow, now, why as askedAt, whys } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const month = 2026 * 12 + 10
const agent = 'finder-1'

type More = Parameters<typeof factNow>[1] & { readonly fact?: FactCounted }

const pageOf = ({ fact = whys.waiting.fact, ...more }: More = {}) =>
  FactPage.of('harbour', factNow(fact, more), clock)
const says = (more: More) => Wording.text(pageOf(more).says)
const stands = (more: More) => Wording.text(pageOf(more).stands ?? [])
const aboutOf = (more: More) => Wording.text(pageOf(more).about)
const choices = (more: More) => pageOf(more).choices.map((one) => one.says)

// docs/specs/004-interface-design/parts.md, "A fact"
describe('a fact at its own address', () => {
  it('says what it is about, how it is counted, and that somebody can ask why', () => {
    expect(PageText.ofFact(pageOf())).toBe(`# 188 errors

- fact: harbour/51/errors
- about: Downloads run out of disk while they unpack.
- counted: Counted from the first error on. A run of a tool or a visit tells the same error once, however often it met it.
- choices: why
`)
    expect(pageOf()).toMatchObject({ project: 'harbour', number: 51 })
    expect(choices({})).toEqual(['Find out why'])
  })

  it('is of a fault by its words, for as long as that is there', () => {
    const fault = { fault: 4, name: 'lines' } as const
    const found = factNow(fault, { value: 3 })
    const page = FactPage.of('harbour', found, clock)

    expect(page).toMatchObject({ address: 'harbour/errors/4' })
    expect([Wording.text(page.says), Wording.text(page.about)]).toEqual([
      '3 lines',
      'no room for <num>',
    ])
    expect(page.choices.map((one) => one.says)).toEqual(['Investigate'])
    const gone = FactPage.of('harbour', { ...found, fact: fault, about: null }, clock)
    expect(Wording.text(gone.about)).toBe('Its last line was forgotten.')
  })

  it('says of an unknown error in which step it came', () => {
    const { about } = pageOf({
      about: {
        place: 'machine',
        step: 'unpack',
        called: null,
        harm: null,
        file: null,
        sentence: null,
      },
    })

    expect(Wording.text(about)).toBe('Something went wrong in the step "unpack".')
  })

  it.each([
    [{ problem: 51, name: 'errors' }, 1, '1 error'],
    [{ problem: 51, name: 'versions' }, 3, '3 versions'],
    [{ problem: 51, name: 'rate' }, 34 / 3_600_000, 'About 34 more errors an hour'],
    [{ problem: 51, name: 'runs' }, 900, '900 runs'],
    [{ problem: 51, name: 'expected' }, 6.1, '6 errors'],
    [{ problem: 51, name: 'after-repair' }, 6, '6 errors'],
    [{ month, name: 'used' }, 9654.7, 'About 9,655 repositories'],
    [{ month, name: 'came-back' }, 0.951, '95 %'],
    [{ month, name: 'three-months' }, 8612.2, 'About 8,612 repositories'],
  ] as const)('says %j alone, with its unit', (fact, value, words) => {
    expect(says({ fact, value })).toBe(words)
  })

  it('names those who are counted, and says "about" of repositories alone', () => {
    const fact = { month, name: 'used' } as const

    expect(says({ fact, value: 5168, users: 'visitors' })).toBe('5,168 visitors')
    expect(says({ fact, value: 612, users: 'visits' })).toBe('612 visits')
  })

  it('says what happened, and who did it', () => {
    const fact = { month, name: 'happened', event: ['build', 'end', 'badly'] } as const
    const nobody = { person: 0, pipeline: 0, agent: 0, test: 9 }

    expect(says({ fact, value: 30 })).toBe('30 times')
    expect(pageOf({ fact }).address).toBe('harbour/2026-11/happened/build/end/badly')
    expect(aboutOf({ fact, by: { ...nobody, person: 1, pipeline: 1200, agent: 3 } })).toBe(
      'Builds that ended badly, in November: 1 time by a person, 1,200 times by a pipeline, and 3 times by an agent.',
    )
    expect(aboutOf({ fact, by: { ...nobody, agent: 2 } })).toBe(
      'Builds that ended badly, in November: 2 times by an agent.',
    )
    expect(aboutOf({ fact, by: nobody, value: 0 })).toBe(
      'Builds that ended badly, in November: it did not happen.',
    )
    // It is on no list any more, but somebody asked after it.
    expect(aboutOf({ fact, by: null })).toBe('Builds that ended badly, in November.')
  })

  it('has the name of what happened in the question alone, once somebody asked', () => {
    const fact = { month, name: 'happened', event: ['build', 'end', 'badly'] } as const
    const page = pageOf({ fact, value: 30, why: askedAt(fact, 30) })

    expect(Wording.text(page.asks ?? [])).toBe(
      'Builds that ended badly, 30 times in November. Why?',
    )
    expect(Wording.text(page.about)).toBe('In November.')
  })

  it('says by which way in repositories came, and what a folder is', () => {
    const used = { month, name: 'used', way: 'terminal' } as const
    const folders = { month, name: 'folders' } as const

    expect(aboutOf({ fact: used })).toBe('Who used it by terminal in November.')
    expect(aboutOf({ fact: folders })).toBe('The folders that it was run on in November.')
    expect(aboutOf({ fact: { ...folders, way: 'action' } })).toBe(
      'The folders that it was run on by action in November.',
    )
    expect(says({ fact: folders, value: 11.7 })).toBe('About 12 folders')
  })

  it('says in which month somebody used the project', () => {
    const about = (at: number) => Wording.text(pageOf({ fact: { month: at, name: 'used' } }).about)

    expect(about(month)).toBe('Who used it in November.')
    expect(about(month - 10)).toBe('Who used it in January.')
    expect(about(month - 11)).toBe('Who used it in December 2025.')
    expect(pageOf({ fact: { month, name: 'used' } })).not.toHaveProperty('number')
  })
})

describe('what somebody asked at a fact', () => {
  it('waits for an agent, with what the fact said when that differs from now', () => {
    const [why, once] = [whys.waiting, 'Asked 9 hours ago']

    expect(stands({ why })).toBe(`${once}. Now it says 188 errors. It waits for an agent.`)
    expect(stands({ why, value: 66 })).toBe(`${once}. It waits for an agent.`)
    expect(choices({ why })).toEqual(['Take it back'])
  })

  it('is not said twice, for its question says who used it, and when', () => {
    const text = PageText.ofFact(pageOf({ fact: whys.asking.fact, why: whys.asking }))

    expect(text).toMatch(/^# Why .* in November\?\n/)
    expect(text).not.toContain('- about:')
  })

  it('is still there when the fact is not', () => {
    expect(stands({ why: whys.waiting, value: 66, isCounted: false })).toBe(
      'Asked 9 hours ago. This is no longer counted. It waits for an agent.',
    )
  })

  it('is in hand, and can be taken back once its agent is silent', () => {
    const { fact, value } = whys.inHand

    expect(stands({ fact, value, why: whys.inHand })).toBe(
      'Asked 9 hours ago. An agent has it, and gave no sign for 1 hour.',
    )
    expect(choices({ why: whys.inHand })).toEqual(['Take it back'])
  })

  it('cannot be taken back while its agent gives signs of life', () => {
    const { task } = whys.inHand
    if (task.state !== 'in hand') throw new Error('it is not in hand')
    const alive = { ...whys.inHand, task: { ...task, lastSign: clock.now - 60_000 } }

    expect(choices({ why: alive })).toEqual([])
    expect(PageText.ofFact(pageOf({ why: alive }))).not.toContain('choices')
  })

  it('offers what its agent asks', () => {
    const { fact, value } = whys.asking
    const page = pageOf({ fact, value, why: whys.asking })

    expect(page.said).toEqual({
      words: 'Do the runs of a fork count?',
      by: 'finder-1',
      at: '07:40',
    })
    expect(page.choices.map((one) => one.name)).toEqual(['Yes', 'No (its own pick)'])
    expect(stands({ fact, value, why: whys.asking })).toBe(
      'Asked 9 hours ago. An agent has it, and waits for an answer.',
    )
  })

  it('has the whole answer, and can be asked again', () => {
    const page = pageOf({ fact: whys.answered.fact, value: 3, why: whys.answered })

    expect(page.said).toEqual({
      words: 'The cache grew by 2 GB in 1.0.3.\n\nIt is never emptied.',
      by: 'finder-1',
      at: '07:40',
    })
    expect(Wording.text(page.stands ?? [])).toBe('Asked 9 hours ago.')
    expect(page.choices.map((one) => one.says)).toEqual(['Ask again'])
  })

  it('has nothing of the empty lines around what an agent said', () => {
    const { answered, givenBack } = whys
    if (answered.task.state !== 'answered') throw new Error('it is not answered')
    if (givenBack.task.state !== 'waiting') throw new Error('it does not wait')
    const wide = { ...answered, task: { ...answered.task, answer: '\n It is.\n' } }
    const back = { agent: 'finder-1', why: ' No.\n' }
    const wideBack = { ...givenBack, task: { ...givenBack.task, givenBack: back } }

    expect(pageOf({ why: wide }).said?.words).toBe('It is.')
    expect(pageOf({ why: wideBack }).said?.words).toBe('No.')
  })

  it('tells an agent the answer on one line, for a line of its own would look like ours', () => {
    const page = pageOf({ fact: whys.answered.fact, value: 3, why: whys.answered })

    expect(PageText.ofFact(page)).toContain(`- why: Asked 9 hours ago.
- said: "The cache grew by 2 GB in 1.0.3. It is never emptied." by finder-1, 07:40
`)
  })

  it('has what was done, the last one first, and all of what was said with it', () => {
    const question = { words: 'Since which release?', choices: ['The last', 'All'], pick: 0 }
    const history = [
      { at: now - 5 * HOUR, did: { does: 'ask why' } },
      { at: now - 4 * HOUR, did: { does: 'take', agent } },
      { at: now - 3 * HOUR, did: { does: 'ask', agent, question } },
      { at: now - 2 * HOUR, did: { does: 'choose', choice: 1 } },
      { at: now - HOUR, did: { does: 'answer', agent, words: ' One of two.\n\nThe other. ' } },
    ] as const
    const page = pageOf({ why: whys.waiting, history })

    expect(page.done.map((one) => Wording.text(one.says))).toEqual([
      'finder-1 answered.',
      'Somebody chose "All".',
      'finder-1 asked what to do.',
      'finder-1 took it.',
      'Somebody asked why.',
    ])
    expect(page.done[0]?.said).toBe('One of two.\n\nThe other.')
    expect(PageText.ofFact(page)).toContain(`## What was done

- 07:40: finder-1 answered.
  - said: "One of two. The other."
`)
  })

  it('says nothing twice that stands above what was done', () => {
    const { answered } = whys
    if (answered.task.state !== 'answered') throw new Error('it is not answered')
    const did = { does: 'answer', agent, words: answered.task.answer } as const
    const before = { ...did, words: 'Nobody knows.' }
    const history = [
      { at: now - 2 * HOUR, did: before },
      { at: now - HOUR, did },
    ]

    expect(pageOf({ why: answered, history }).done.map(({ said }) => said)).toEqual([
      undefined,
      'Nobody knows.',
    ])
  })

  it('says why an agent gave it back', () => {
    const page = pageOf({ why: whys.givenBack })

    expect(Wording.text(page.stands ?? [])).toMatch(
      /An agent gave it back, so it waits for the next one\.$/,
    )
    expect(page.said).toEqual({ words: 'I may not read the logs.', by: 'finder-1', at: '07:40' })
  })
})
