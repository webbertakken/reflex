import { describe, expect, it } from 'vitest'
import { Consent, type Situation } from './consent.ts'

const person: Situation = {
  said: null,
  cause: 'person',
  isPipeline: false,
  answered: null,
  canAsk: true,
}
const pipeline: Situation = { ...person, cause: 'pipeline', isPipeline: true, canAsk: false }

// docs/specs/009-sending/tool.md, "Who is asked"
describe('whether a tool may tell', () => {
  it.each<[string, Partial<Situation>, string]>([
    ['asks a person at a terminal', {}, 'ask'],
    ['keeps to a yes', { answered: 'on' }, 'on'],
    ['keeps to a no', { answered: 'off' }, 'off'],
    ['tells nothing where nobody can answer', { canAsk: false }, 'off'],
    ['never asks an agent', { cause: 'agent' }, 'off'],
    ['tells of an agent when its person said yes', { cause: 'agent', answered: 'on' }, 'on'],
    ['tells nothing of a test', { cause: 'test', isPipeline: true, answered: 'on' }, 'off'],
    ['tells of a test when told to', { cause: 'test', said: 'on' }, 'on'],
    ['prints when told to', { said: 'print', answered: 'off' }, 'print'],
    ['hears the switch before an answer', { said: 'off', answered: 'on' }, 'off'],
  ])('%s', (_, situation, expected) => {
    expect(Consent.of({ ...person, ...situation })).toBe(expected)
  })

  it.each<[string, Partial<Situation>, string]>([
    ['tells', {}, 'on'],
    ['tells of an agent as well', { cause: 'agent' }, 'on'],
    ['does not go by an answer on the machine', { answered: 'off' }, 'on'],
    ['hears the switch', { said: 'off' }, 'off'],
  ])('in a pipeline it %s', (_, situation, expected) => {
    expect(Consent.of({ ...pipeline, ...situation })).toBe(expected)
  })
})

describe('an answer', () => {
  it.each(['y', 'Y', 'yes', ' Yes '])('is a yes for %j', (typed) => {
    expect(Consent.read(typed)).toBe('on')
  })

  it.each(['', 'n', 'no', 'yep', 'yesterday', 'sure y'])('is a no for %j', (typed) => {
    expect(Consent.read(typed)).toBe('off')
  })

  it('is remembered as one of two words', () => {
    expect(['on\n', 'off', 'maybe', ''].map(Consent.remembered)).toEqual(['on', 'off', null, null])
  })
})
