import { describe, expect, it } from 'vitest'
import { agentName } from './agent-name.ts'

// docs/specs/004-interface-design/parts.md, "What was done"
describe('what people call an agent', () => {
  it.each([
    ['runa-0f0c', 'Runa'],
    ['runa-mona-harbour-3-1798575730868', 'Runa'],
    ['night-mender-4a5f', 'Night-mender'],
  ])('is without what a program added: %s', (name, known) => {
    expect(agentName(name)).toBe(known)
  })

  it.each(['mender-1', 'coffee-cafe', 'runa'])('is its own name otherwise: %s', (name) => {
    expect(agentName(name)).toBe(name)
  })

  it('is an agent where nothing else is left', () => {
    expect(agentName('17-1798575730868')).toBe('An agent')
  })
})
