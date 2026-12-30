import type { ProjectPage } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { readOf } from './read-page.ts'
import { changedOf } from './what-changed.ts'

type Changed = NonNullable<ProjectPage['changed']>

const words = (text: string) => [{ is: 'words', text }] as const

const late: Changed['events'][number] = {
  name: 'Ships late',
  at: 'ship/late',
  verdict: 'worse',
  means: 'A ship came late.',
  now: 80,
  beside: { now: 80, was: 20, since: null },
  was: 'was 20',
  how: '4 times as often',
  since: words('since 2.8.0'),
  madeOf: null,
}

const drawn = (its: Partial<typeof late> = {}) =>
  changedOf('mona/ferry', {
    span: 7,
    within: 'in 7 days, beside the 7 days before',
    says: words('One thing got worse.'),
    events: [{ ...late, ...its }],
  }).html

// docs/specs/004-interface-design/parts.md, "What changed"
describe('what changed', () => {
  it('has what it is, how much of it there is, and since when', () => {
    expect(readOf(drawn())).toMatch(
      /What changed in 7 days, beside the 7 days before Got worse: Ships late A ship came late\. 80 was 20 4 times as often since 2\.8\.0/,
    )
    expect(drawn()).toMatch(/href="\/mona\/ferry\/happened\/ship\/late\?days=7"/)
  })

  it('has both counts as bars that can be held against each other', () => {
    expect(drawn()).toContain('class="was" width="25.0"')
    expect(drawn()).toMatch(/class="is-now worse"\s+y="13"\s+width="100.0"/)
    expect(drawn({ now: 0, beside: { now: 0, was: 0, since: null } })).not.toMatch(/NaN|Infinity/)
  })

  it('has bars of the hours alone that both days have', () => {
    const html = drawn({
      now: 141,
      beside: { now: 50, was: 100, since: 'since 02:00' },
      was: '50 since 02:00, was 100',
    })

    expect(readOf(html)).toContain('141 50 since 02:00, was 100')
    expect(html).toContain('class="was" width="100.0"')
    expect(html).toMatch(/class="is-now worse"\s+y="13"\s+width="50.0"/)
  })

  it('says no more than its name where nobody told what it means', () => {
    expect(readOf(drawn({ means: null }))).toContain('Ships late 80 was 20')
  })

  it('says which kinds of it changed, of which together there is no page', () => {
    const html = drawn({ at: null, madeOf: 'In fog 60, On ice 20' })

    expect(readOf(html)).toContain('Ships late In fog 60, On ice 20. 80 was 20')
    expect(html).not.toContain('<a ')
  })
})
