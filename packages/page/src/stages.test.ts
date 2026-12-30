import type { Stage } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { stagesOf } from './stages.ts'

const stage = (is: Stage['is'], more: Partial<Stage> = {}): Stage => ({
  name: 'Watched',
  is,
  at: null,
  says: [],
  ...more,
})

const htmlOf = (...all: readonly Stage[]) => stagesOf({ name: 'The repair', all }).html

// docs/specs/004-interface-design/parts.md, "The way of a repair"
describe('the way of a repair on a page', () => {
  it('says aloud how far each stage is, and marks the one that is alive', () => {
    const html = htmlOf(stage('done'), stage('alive'), stage('ahead'), stage('failed'))

    expect(html.match(/<span class="vh">, [^<]*/g)).toEqual(
      ['done', 'now', 'to come', 'failed'].map((far) => `<span class="vh">, ${far}`),
    )
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
  })

  it('quotes what its agent says was wrong', () => {
    expect(htmlOf(stage('done', { found: 'No <folder>.' }))).toContain(
      'What was wrong: <q>No &lt;folder&gt;.</q>',
    )
  })

  it('has its time, its words and a bar only where those are known', () => {
    expect(htmlOf(stage('ahead'))).not.toMatch(/class="(?:when|quiet|proof)"/)
    expect(
      htmlOf(
        stage('alive', { at: '07:40', says: [{ is: 'words', text: 'Since 05:40.' }], share: 0 }),
      ),
    ).toMatch(/class="when">07:40<[^]*class="quiet">Since 05:40\.<[^]*class="proof"/)
  })

  it('is green only where it is proven', () => {
    expect(htmlOf(stage('done', { name: 'Proven' }))).toContain('class="is-done proves"')
    expect(htmlOf(stage('done'))).toContain('class="is-done"')
  })
})
