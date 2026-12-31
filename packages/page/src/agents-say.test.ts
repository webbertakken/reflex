import type { Part, Progress } from '@reflex/handover'
import { describe, expect, it } from 'vitest'
import { agentsSay } from './agents-say.ts'

const partOf = (...all: readonly (Progress | undefined)[]): Part => ({
  name: 'Look',
  things: all.map((progress) => ({
    project: 'tram',
    mark: 'waiting',
    says: [],
    ...(progress && { progress }),
  })),
  more: null,
  works: null,
})

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('how the work of agents stands, in a line', () => {
  it('counts what they work on, what waits, what is watched and what held', () => {
    const watched = { is: 'watched', share: 0.5 } as const

    expect(
      agentsSay(
        partOf({ is: 'working' }, { is: 'silent' }, { is: 'waiting' }, watched, { is: 'held' }),
      ),
    ).toBe('Two worked on, one waiting for an agent, one watched, one held.')
    expect(agentsSay(partOf({ is: 'held' }, { is: 'closed' }))).toBe(
      'One held, one over by itself.',
    )
    expect(agentsSay(partOf(watched, undefined))).toBe('One watched, one asked after.')
  })
})
