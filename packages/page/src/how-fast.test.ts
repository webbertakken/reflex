import type { HowFast, OnScale } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { fastOf } from './how-fast.ts'
import { readOf } from './read-page.ts'

const door: OnScale = {
  name: 'Opening a door',
  means: 'Until it is open.',
  now: '140 ms',
  was: null,
  rating: 'could be better',
  verdict: null,
  place: 0.4567,
  bounds: ['100 ms', '400 ms'],
}

const drawn = (its: Partial<HowFast> = {}) =>
  fastOf('mona/ferry', { first: [door], others: [], few: [], ...its }).html

const turned = (verdict: OnScale['verdict'], was: string | null) =>
  readOf(drawn({ first: [{ ...door, verdict, was }] }))

// docs/specs/004-interface-design/parts.md, "The scale"
describe('the scale of how fast something is', () => {
  it('has the number, its place, both bounds and the word for it', () => {
    expect(readOf(drawn())).toContain(
      'Opening a door Until it is open. 140 ms 100 ms 400 ms Could be better',
    )
    expect(drawn()).toContain('<rect x="45.7%"')
    expect(drawn()).toContain('class="word is-could-be-better"')
    expect(drawn()).toContain('href="/mona/ferry/happened/Opening%20a%20door?days=7"')
  })

  it('says when it got slower or faster, and what it was', () => {
    expect(turned('worse', '90 ms')).toContain('slower than before, was 90 ms')
    expect(turned('better', '1 s')).toContain('faster than before, was 1 s')
    expect(turned(null, '1 s')).not.toContain('was')
    expect(turned('worse', null)).not.toContain('slower')
  })

  it('names the others, and folds what came too rarely', () => {
    const html = drawn({ first: [], others: ['A lift'], few: ['A crane', 'A gate'] })

    expect(readOf(html)).toContain('As well: A lift.')
    expect(readOf(html)).toContain('2 more came too rarely to tell A crane, A gate.')
    expect(html).not.toContain('class="fast"')
    expect(readOf(drawn())).not.toContain('too rarely')
  })
})
