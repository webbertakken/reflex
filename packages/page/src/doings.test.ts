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
  by: by(300, 900),
  holds: [
    { name: 'Loaded', count: 1000, by: by(250, 750) },
    { name: 'Greeted', count: 200, by: by(200) },
  ],
  isInOrder: false,
  others: 3,
}

const doings: Doings = {
  says: 'Ships 1,200.',
  groups: [ships],
  others: ['Lights', 'Horns'],
  doers: ['person', 'agent'],
  unused: { names: ['Bells', 'Flags'], others: 4 },
}

const drawn = (its: Partial<Doings> = {}) =>
  doingsOf('mona/ferry', { ...doings, ...its }, 'beside the pages').html

// docs/specs/004-interface-design/parts.md, "What is done"
describe('what is done, as bars', () => {
  it('has each group with its question, its number and its names', () => {
    expect(readOf(drawn())).toMatch(
      /Ships &amp; boats 1,200 What came in\? Loaded 1,000 : 250 people, 750 agents Greeted 200 : 200 people 3 more/,
    )
    expect(drawn()).toContain('href="/mona/ferry/happened/Ships%20%26%20boats?days=7"')
  })

  it('has three questions beside the pages of a site, and the others behind one press', () => {
    const groups = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ ...ships, name }))

    expect(readOf(drawn({ groups }))).toMatch(
      /C 1,200 [^]*2 more questions with their answers D 1,200/,
    )
    expect(drawn()).not.toContain('more questions')
  })

  it('is folded where somebody only asks for it, with what is in it in a line', () => {
    const { html } = doingsOf('mona/ferry', doings, 'folded')

    expect(readOf(html)).toContain('What is done here In 7 days: Ships 1,200. people agents')
    expect(html).toContain('<details class="folded">')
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
    expect(readOf(html)).not.toContain('people')
  })

  it('leads to all of it, and says what has no room and what nobody ever did', () => {
    expect(readOf(drawn())).toContain('All that happens here With Lights, Horns as well.')
    expect(readOf(drawn())).toContain('6 things that nobody ever did Bells, Flags and 4 more.')
    expect(readOf(drawn({ others: [], unused: null }))).toMatch(/All that happens here $/)
    expect(readOf(drawn({ unused: { names: ['Bells'], others: 0 } }))).toContain('did Bells.')
  })

  it('has steps in a list with an order, and no question where its makers asked none', () => {
    const group = { ...ships, isInOrder: true, means: null, others: 0 }

    expect(drawn({ groups: [group] })).toContain('<ol>')
    expect(readOf(drawn({ groups: [group] }))).not.toMatch(/What came in|3 more/)
  })
})
