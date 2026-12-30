import { describe, expect, it } from 'vitest'
import { asked, asleep, opened, clock, sent, thereWith } from './ferry.ts'
import { HappenedPage } from './happened-page.ts'
import { howItWent } from './how-it-went.ts'
import { Wording } from './wording.ts'

const saysOf = (...daily: readonly (typeof sent)[]) => {
  const { says, more } = howItWent(
    HappenedPage.of('ferry', thereWith({ daily: [sent, ...daily] }), 7, clock).changed,
  )
  return [Wording.text(says), more]
}

// docs/specs/004-interface-design/pages.md, "What happens in all projects"
describe('how it went', () => {
  it('counts what got worse and what got better, and behind that the others', () => {
    const other = ' One other changed, neither good nor bad.'

    expect(saysOf(asleep, opened, asked)).toEqual([
      'One thing got worse, and one got better.',
      other,
    ])
    expect(saysOf(asleep, asked)).toEqual(['One thing got worse, and nothing got better.', other])
    expect(saysOf(opened)).toEqual(['One thing got better, and nothing got worse.', ''])
  })

  it('is calm without either', () => {
    expect(saysOf(asked)).toEqual(['One thing changed more than usual.', ''])
    expect(saysOf()).toEqual(['Nothing changed more than usual.', ''])
  })
})
