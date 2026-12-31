import type { ActOfAgent } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { AgentAct } from './agent-act.ts'

const agent = 'spinner.01a2_b-7'
const read = (sent: object) => AgentAct.read(JSON.stringify(sent))

// docs/specs/008-tasks/tasks.md, "The way in for agents"
describe('what an agent says', () => {
  it.each<ActOfAgent & { readonly does: Exclude<ActOfAgent['does'], 'ask'> }>([
    { agent, does: 'take' },
    { agent, does: 'alive' },
    { agent, does: 'done', version: '1.0.5' },
    {
      agent,
      does: 'done',
      version: '1.0.5',
      found: 'No folder.',
      noticed: 'could not open a room',
    },
    { agent, does: 'answer', words: 'It grew.' },
    { agent, does: 'give back', why: 'I may not read the logs.' },
  ])('can be that it does %j', (act) => {
    expect(read(act)).toEqual({ read: act })
  })

  it('can be a question', () => {
    const question = { words: 'Which mirror?', choices: ['Ours', 'Theirs'], pick: 1 }

    expect(read({ agent, does: 'ask', ...question })).toEqual({
      read: { agent, does: 'ask', question },
    })
  })

  it.each([
    // What a person decides.
    [
      { agent, does: 'choose', choice: 1 },
      'does has to be take, alive, ask, done, decline, answer, give back or',
    ],
    [
      { agent, does: 'take back' },
      'does has to be take, alive, ask, done, decline, answer, give back or join',
    ],
    [{ does: 'take' }, 'agent has to be there'],
    [{ agent: '', does: 'take' }, 'agent has to be 1 to 60 letters'],
    [{ agent: 'two words', does: 'take' }, 'agent has to be 1 to 60 letters'],
    [{ agent: 'a'.repeat(61), does: 'take' }, 'agent has to be 1 to 60 letters'],
    [{ agent, does: 'done' }, 'version has to be there'],
    [
      { agent, does: 'done', version: '1.0.5', noticed: 'No room.' },
      'noticed has to go on after "Somebody"',
    ],
    [{ agent, does: 'take', version: '1.0.5' }, 'it has an unknown field: version'],
    [
      { agent, does: 'ask', words: 'Which?', choices: ['1', '2', '3', '4'], pick: 0 },
      'choices has to be at most 3',
    ],
    [{ agent, does: 'ask', words: 'Which?', choices: ['1', '2'], pick: 3 }, 'pick has to be 0, 1'],
  ])('is refused as %j', (sent, why) => {
    expect(read(sent)).toHaveProperty('refused', expect.stringContaining(why))
  })
})
