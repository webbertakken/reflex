import { describe, expect, it } from 'vitest'
import { nounOf } from './vital-said.ts'

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('what a number counts', () => {
  it.each([
    ['Turns', 'turns', 'turn'],
    ['All Visitors', 'visitors', 'visitor'],
    ['Pages opened', 'pages opened', 'page opened'],
    ['repositories', 'repositories', 'repository'],
    ['Passes', 'passes', 'passes'],
    ['Playing', 'playing', 'playing'],
  ])('is said within a sentence, by one where there is one: %s', (name, many, one) => {
    expect([nounOf(name, 0), nounOf(name, 7), nounOf(name, 1)]).toEqual([many, many, one])
  })
})
