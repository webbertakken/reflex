import { describe, expect, it } from 'vitest'
import { usageIn } from './usage.ts'
import { Wording } from './wording.ts'

const nothing = { by: null, fresh: null, cameBack: null, threeMonths: null }

const told = (...asked: Parameters<typeof usageIn>) =>
  Object.values(usageIn(...asked)).map(Wording.text)

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('who used a project in one time', () => {
  it('is told in the words of its project', () => {
    expect(told({ by: 7, fresh: 2, cameBack: 0.4, threeMonths: 1 }, 'visitors')).toEqual([
      '7 visitors',
      '2',
      '40 %',
      '1',
    ])
    expect(told({ ...nothing, by: 612 }, 'visits')).toEqual([
      '612 visits',
      ...Array.from({ length: 3 }, () => 'not asked there'),
    ])
  })

  it('is not known where nobody can tell', () => {
    expect(told(nothing, 'repositories')).toEqual(Array.from({ length: 4 }, () => 'not known'))
  })
})
