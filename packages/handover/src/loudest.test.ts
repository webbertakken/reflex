import { describe, expect, it } from 'vitest'
import { faultSeen } from './fault-story.ts'
import { LinesAmong } from './lines-among.ts'
import { Loudest } from './loudest.ts'

const of = (came: readonly number[], isOfAll = false) => {
  const sources = came.map((many, nth) => ({
    name: `harbour-s${nth}`,
    isLasting: false,
    came: many,
  }))
  const counted = LinesAmong.counted(
    [{ project: 'harbour', counted: { ...faultSeen.counted, sources } }],
    1,
  )
  return Loudest.of(counted, [['within', '7d']], isOfAll)
}

describe('who wrote nearly all lines', () => {
  it('names as few as wrote 80 of a hundred, and leads to the lines of the others', () => {
    expect(of([5, 5, 60, 30])).toBeNull()
    expect(of([5, 60, 3, 30, 2])).toEqual({
      says: 's1 and s3 wrote 90 of every 100 lines.',
      to: '?within=7d&not-from=harbour-s1&not-from=harbour-s3',
    })
    expect(of([80, 10, 5, 5], true)?.says).toBe('s0 of harbour wrote 80 of every 100 lines.')
  })

  it('says nothing while more than three are needed, or too few are left', () => {
    expect(of([25, 25, 25, 25, 1, 1, 1])).toBeNull()
    expect(of([99, 1, 1])).toBeNull()
    expect(of([])).toBeNull()
  })
})
