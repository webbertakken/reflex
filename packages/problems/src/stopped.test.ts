import { describe, expect, it } from 'vitest'
import type { InVersion } from './problem.ts'
import { Stopped } from './stopped.ts'

const HOUR = 3_600_000

const versions = (...counts: [errors: number, runs: number][]): InVersion[] =>
  counts.map(([errors, runs], day) => ({
    version: { name: `1.0.${day}`, cameOut: day },
    errors,
    runs,
  }))

const goesOn = { errors: 10, during: 10 * HOUR, silentFor: 0 }
const silent = { errors: 10, during: 10 * HOUR, silentFor: 5 * HOUR }

// docs/specs/008-tasks/tasks.md, "Trust"
describe('an error that stopped before its repair was out', () => {
  const those = [
    { version: { name: '1.0.0', cameOut: 0 }, errors: 9, runs: 90 },
    { version: { name: '1.0.1', cameOut: 9 * HOUR }, errors: 0, runs: 90 },
  ]
  const before = (about: Partial<Parameters<typeof Stopped.beforeRepair>[0]> = {}) =>
    Stopped.beforeRepair({ repairedIn: '1.0.1', versions: those, lastError: 7 * HOUR, ...about })

  it('did not come for an hour or more, and for longer than it ever stayed away', () => {
    expect(before()).toBe(2 * HOUR)
    expect(before({ lastError: 8 * HOUR })).toBe(HOUR)
    expect(before({ pause: HOUR })).toBe(2 * HOUR)
  })

  it('is none that came within the hour, that stayed away as long before, or that came after it', () => {
    expect(before({ lastError: 8 * HOUR + 1 })).toBeNull()
    expect(before({ pause: 2 * HOUR })).toBeNull()
    expect(before({ lastError: 12 * HOUR })).toBeNull()
  })

  it('is not known of a version that told nothing', () => {
    expect(before({ repairedIn: '1.0.2' })).toBeNull()
  })
})

// docs/specs/007-problems/problems.md, "What stopped"
describe('an error that stopped', () => {
  it('is one that did not come for longer than chance explains', () => {
    expect(Stopped.of({ versions: versions([11, 100]), rate: silent })).toEqual({
      is: 'silent',
      for: 5 * HOUR,
    })
  })

  it('is one that newer versions do not have, though it still comes from older ones', () => {
    const those = versions([3, 50], [8, 50], [0, 60], [0, 40])
    expect(Stopped.of({ versions: those, rate: goesOn })).toEqual({
      is: 'only in older versions',
      runs: 100,
      since: { name: '1.0.2', cameOut: 2 },
    })
    expect(Stopped.of({ versions: those, rate: silent })).toMatchObject({
      is: 'only in older versions',
    })
  })

  it('is gone from the first version that ran without it, and not from one that never ran', () => {
    const those = versions([3, 50], [8, 50], [0, 0], [0, 60], [0, 40])

    expect(Stopped.of({ versions: those, rate: goesOn })).toEqual({
      is: 'only in older versions',
      runs: 100,
      since: { name: '1.0.3', cameOut: 3 },
    })
  })

  it('is none that newer versions ran without for no longer than it stayed away before', () => {
    const those = [
      { from: 0, to: 18, errors: 18 },
      { from: 18, to: 23, errors: 0 },
    ].map(({ from, to, errors }) => ({
      version: { name: `1.0.${from}`, cameOut: from * HOUR },
      errors,
      runs: 900,
      told: { from: from * HOUR, to: to * HOUR },
    }))
    const isStopped = (pause: number) =>
      Stopped.of({ versions: those, rate: { ...goesOn, pause: pause * HOUR } }) !== null

    expect([isStopped(0), isStopped(4), isStopped(14)]).toEqual([true, true, false])
  })

  it.each([
    ['whose newer versions hardly ran yet', versions([11, 100], [0, 5])],
    ['whose newer versions never ran', versions([11, 100], [0, 0])],
    ['that the newest version has', versions([5, 100], [0, 900], [1, 900])],
    ['of which no version is known', []],
  ])('is none %s', (_, those) => {
    expect(Stopped.of({ versions: those, rate: goesOn })).toBeNull()
  })

  it('is none that came once in a version, however long the next one ran', () => {
    expect(Stopped.of({ versions: versions([1, 5], [0, 9000]), rate: goesOn })).toBeNull()
  })
})
