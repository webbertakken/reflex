import type { FactNow } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { FactPage } from './fact-page.ts'
import { clock, whys } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const month = 2026 * 12 + 10

const pageOf = (more: Partial<FactNow> = {}) =>
  FactPage.of(
    'harbour',
    {
      fact: whys.waiting.fact,
      users: 'projects',
      value: 188,
      isCounted: true,
      about: whys.waiting.about,
      why: null,
      ...more,
    },
    clock,
  )
const says = (more: Partial<FactNow>) => Wording.text(pageOf(more).says)
const stands = (more: Partial<FactNow>) => Wording.text(pageOf(more).stands ?? [])
const choices = (more: Partial<FactNow>) => pageOf(more).choices.map((one) => one.says)

// docs/specs/004-interface-design/parts.md, "A fact"
describe('a fact at its own address', () => {
  it('says what it is about, how it is counted, and that somebody can ask why', () => {
    expect(PageText.ofFact(pageOf())).toBe(`# 188 errors

- fact: harbour/51/errors
- about: Downloads run out of disk while they unpack.
- counted: Counted from the first error on. A run of a tool or a visit tells the same error once, however often it met it.
- choices: why
`)
    expect(pageOf()).toMatchObject({ product: 'harbour', number: 51 })
    expect(choices({})).toEqual(['Find out why'])
  })

  it('says of an unknown error in which step it came', () => {
    const { about } = pageOf({ about: { step: 'unpack', sentence: null } })

    expect(Wording.text(about)).toBe('An unknown error in the step "unpack".')
  })

  it.each([
    [{ problem: 51, name: 'errors' }, 1, '1 error'],
    [{ problem: 51, name: 'versions' }, 3, '3 versions'],
    [{ problem: 51, name: 'rate' }, 34 / 3_600_000, 'About 34 more errors an hour'],
    [{ problem: 51, name: 'runs' }, 900, '900 runs'],
    [{ problem: 51, name: 'expected' }, 6.1, '6 errors'],
    [{ problem: 51, name: 'after-repair' }, 6, '6 errors'],
    [{ month, name: 'used' }, 9654.7, 'About 9,655 projects'],
    [{ month, name: 'came-back' }, 0.951, '95 %'],
    [{ month, name: 'three-months' }, 8612.2, 'About 8,612 projects'],
  ] as const)('says %j alone, with its unit', (fact, value, words) => {
    expect(says({ fact, value })).toBe(words)
  })

  it('names those who are counted, and says "about" of projects alone', () => {
    const fact = { month, name: 'used' } as const

    expect(says({ fact, value: 5168, users: 'visitors' })).toBe('5,168 visitors')
    expect(says({ fact, value: 612, users: 'visits' })).toBe('612 visits')
  })

  it('says in which month somebody used the product', () => {
    const about = (at: number) =>
      Wording.text(pageOf({ fact: { month: at, name: 'used' }, about: null }).about)

    expect(about(month)).toBe('Who used it in November.')
    expect(about(month - 10)).toBe('Who used it in January.')
    expect(about(month - 11)).toBe('Who used it in December 2025.')
    expect(pageOf({ fact: { month, name: 'used' }, about: null })).not.toHaveProperty('number')
  })
})

describe('what somebody asked at a fact', () => {
  it('waits for an agent, with what the fact said when that differs from now', () => {
    const [why, once] = [whys.waiting, 'Asked 9 hours ago']

    expect(stands({ why })).toBe(`${once}, when it said 66 errors. It waits for an agent.`)
    expect(stands({ why, value: 66 })).toBe(`${once}. It waits for an agent.`)
    expect(choices({ why })).toEqual(['Take it back'])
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
    const page = pageOf({ fact, value, about: null, why: whys.asking })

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

  it('says why an agent gave it back', () => {
    const page = pageOf({ why: whys.givenBack })

    expect(Wording.text(page.stands ?? [])).toMatch(
      /An agent gave it back, so it waits for the next one\.$/,
    )
    expect(page.said).toEqual({ words: 'I may not read the logs.', by: 'finder-1', at: '07:40' })
  })
})
