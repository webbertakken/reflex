import { describe, expect, it } from 'vitest'
import { Met } from './met.ts'
import type { InVersion } from './problem.ts'

const version = (errors: number, runs: number, told?: InVersion['told']): InVersion => ({
  version: { name: `1.0.${runs}`, cameOut: runs },
  errors,
  runs,
  ...(told && { told }),
})

const isByFew = (errors: number, runs: number): boolean =>
  Met.isByFew({ versions: [version(errors, runs)], harm: null, sentence: null })

const told = { from: 0, to: 1 }

// docs/specs/007-problems/problems.md, "What hits very few"
describe('who meets a problem', () => {
  it('is counted in the versions that have it', () => {
    expect(Met.of({ versions: [version(2, 100), version(0, 900), version(1, 50)] })).toEqual({
      errors: 3,
      runs: 150,
    })
  })

  it('is known to nobody where its errors come in no run', () => {
    const one = version(2, 100)
    expect(Met.of({ versions: [one], isOutsideRuns: true })).toBeNull()
    expect(Met.of({ versions: [version(2, 0)] })).toBeNull()
    expect(Met.of({ versions: [version(9, 8, told)] })).toBeNull()
    expect(Met.of({ versions: [version(9, 8)] })).toEqual({ errors: 9, runs: 8 })
  })

  it('is hardly anybody below one in a thousand', () => {
    expect([isByFew(6, 36_000), isByFew(6, 6001), isByFew(6, 6000)]).toEqual([true, true, false])
  })

  it('is nobody where the makers say that nobody notices, unless its words are known', () => {
    const its = { versions: [version(6, 6000)], harm: 'nobody noticed, for it runs again' }
    const sentence = { words: 'no room left', owner: 'project' } as const

    expect(Met.isByFew({ ...its, sentence: null })).toBe(true)
    expect(Met.isByFew({ ...its, sentence })).toBe(false)
  })

  it('is no hardly anybody where its makers say what somebody could not do, or nobody counted', () => {
    const versions = [version(6, 36_000)]
    expect(Met.isByFew({ versions, harm: 'could not open a room', sentence: null })).toBe(false)
    expect(Met.isByFew({ versions, harm: null, sentence: null, isOutsideRuns: true })).toBe(false)
  })
})
