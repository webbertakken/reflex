import type { Doings, DoingsInGroup } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { doingsOf } from './doings.ts'
import { readOf } from './read-page.ts'

const by = (person: number, agent = 0, pipeline = 0) => ({ person, agent, pipeline })

const ships: DoingsInGroup = {
  name: 'Ships & boats',
  means: 'What came in?',
  count: 1200,
  often: '1,200',
  of: null,
  shares: [],
  byFew: null,
  ended: null,
  late: [],
  by: by(300, 900),
  holds: [
    { name: 'Loaded', count: 1000, by: by(250, 750) },
    { name: 'Greeted', count: 200, by: by(200) },
  ],
  isInOrder: false,
  others: 3,
}

const doings: Doings = {
  title: 'What people and agents do',
  within: 'in 7 days',
  days: 7,
  groups: [ships],
  others: ['Lights', 'Horns'],
  doers: ['person', 'agent'],
  unused: { names: ['Bells', 'Flags'], others: 4 },
}

const drawn = (its: Partial<Doings> = {}) => doingsOf('mona/ferry', { ...doings, ...its }).html

// docs/specs/004-interface-design/parts.md, "What is done"
describe('what is done, as bars', () => {
  it('has each group with its question, its number and its names', () => {
    expect(readOf(drawn())).toMatch(
      /Ships &amp; boats 1,200 What came in\? Loaded 1,000 : 250 people, 750 agents Greeted 200 : 200 people 3 more/,
    )
    expect(drawn()).toContain('href="/mona/ferry/happened/Ships%20%26%20boats?days=7"')
  })

  it('says who did how much of it in the place of the question, and what its number counts', () => {
    const byFew = 'Without Loaded, 90 times.'
    const ended = 'How they ended: Sunk 3.'
    const group = {
      ...ships,
      shares: ['agents 75 %', 'people 25 %'],
      of: 'landings',
      byFew,
      ended,
      late: ['Lit: 1.'],
    }
    const read = readOf(drawn({ groups: [group], within: 'in 24 hours', days: 1 }))

    expect(read).toContain('What people and agents do in 24 hours')
    expect(read).toContain('1,200 landings Agents 75 %, people 25 % Loaded 1,000')
    expect(read).toContain(`3 more ${ended} Lit: 1. ${byFew}`)
    expect(drawn({ days: 1 })).toContain('boats?days=1"')
  })

  it('has three questions, and the others behind one press', () => {
    const groups = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ ...ships, name }))

    expect(readOf(drawn({ groups }))).toMatch(
      /C 1,200 [^]*2 more questions with their answers D 1,200/,
    )
    expect(drawn()).not.toContain('more questions')
  })

  it('has each bar in pieces by who did it, one behind the other', () => {
    expect(drawn()).toMatch(
      /class="by-person" x="0.0" width="25.0"[^]*class="by-agent" x="25.0" width="75.0"/,
    )
    expect(readOf(drawn())).toContain('in 7 days people agents Ships')
  })

  it('has bars of one piece where all of it was done by the same', () => {
    const html = drawn({ doers: [] })

    expect(html).not.toContain('by-person')
    expect(html).toContain('class="by-agent" x="0.0" width="100.0"')
    expect(html).not.toContain('class="doers"')
  })

  it('leads to all of it, and says what nobody ever did', () => {
    expect(readOf(drawn())).toContain(
      'All that happens here Nobody ever did: Bells, Flags and 4 more.',
    )
    expect(readOf(drawn({ unused: null }))).toMatch(/All that happens here $/)
    expect(readOf(drawn({ unused: { names: ['Bells'], others: 0 } }))).toContain('did: Bells.')
  })

  it('has steps in a list with an order, and no question where its makers asked none', () => {
    const group = { ...ships, isInOrder: true, means: null, others: 0 }

    expect(drawn({ groups: [group] })).toContain('<ol>')
    expect(readOf(drawn({ groups: [group] }))).not.toMatch(/What came in|3 more/)
  })
})
