import { describe, expect, it } from 'vitest'
import { GroupOver } from './group-over.ts'

type Drawn = readonly [name: string, began: number, ended: number | null]

const together = (...all: readonly Drawn[]) =>
  GroupOver.together(all, ([, began, ended]) => ({ began, ended })).map(([name]) => name)

const atMost = (times: number | null) => ({ times, budget: { atMost: 50 } })
const atLeast = (times: number) => ({ times, budget: { atLeast: 50 } })

// docs/specs/015-measurements/measurements.md, "One problem"
describe('measurements of a group that are over their budget', () => {
  it('are one problem when they are so at the same time, also by way of another', () => {
    expect(together(['a', 8, null], ['b', 1, 5], ['c', 4, 9])).toEqual(['a', 'c', 'b'])
  })

  it('are not when one ended before the other began', () => {
    expect(together(['a', 1, 3], ['b', 5, null], ['c', 6, null])).toEqual(['b', 'c'])
    expect(together(['a', 1, 3], ['b', 5, 7])).toEqual(['b'])
  })

  it('are none without one that ever was', () => {
    expect(together()).toEqual([])
  })
})

describe('the heading of a problem of a group', () => {
  it.each([
    ['takes 1.5 times its budget.', [atMost(1.2), atMost(1.54), atMost(null)]],
    ['takes 120 times its budget.', [atMost(123)]],
    ['is just over its budget.', [atMost(1.04)]],
    ['is just over its budget.', [atMost(null)]],
    ['is just over its budget.', [{ times: null, budget: null }]],
    ['is just over its budget.', []],
    ['reaches 70% of its budget.', [atLeast(0.709), atMost(1.3)]],
    ['takes 1.6 times its budget.', [atLeast(0.709), atMost(1.6)]],
  ])('says that it %s', (says, all) => {
    expect(GroupOver.heading('Moving a stop', all)).toBe(`Moving a stop ${says}`)
  })
})
