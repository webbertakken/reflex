import { describe, expect, it } from 'vitest'
import { Vocabulary } from './vocabulary.ts'

const whole = {
  users: 'repositories',
  events: { build: { start: [], end: ['well', 'badly'] } },
  steps: ['pull', 'build'],
  platforms: ['ubuntu', 'docker'],
  ways: { terminal: 200, action: 1000 },
  sentences: [
    {
      words: 'no space left on device while pulling [image]',
      owner: 'project',
      repair: 'a full disk',
      means: 'Builds run out of disk while they pull an image.',
    },
    { words: 'file not found: [file]', owner: 'user' },
  ],
}

const read = (sent: unknown) => Vocabulary.read(JSON.stringify(sent))

describe('Vocabulary.again', () => {
  it.each([[whole], [{ users: 'visits' }]])(
    'reads %j as it was read before it was kept',
    (sent) => {
      expect({ read: Vocabulary.again(JSON.stringify(sent)) }).toEqual(read(sent))
    },
  )

  it.each(['null', '[]', '{}', '{"users":7}'])('takes no %s, which was never read', (text) => {
    expect(() => Vocabulary.again(text)).toThrow(
      'the vocabulary that is kept: users has to be there',
    )
  })
})

describe('Vocabulary.read', () => {
  it('reads all that a project may tell', () => {
    expect(read(whole)).toEqual({ read: whole })
  })

  it.each(['repositories', 'visitors', 'visits'])(
    'needs only how users are counted, as %s',
    (users) => {
      expect(read({ users })).toEqual({
        read: { users, events: {}, steps: [], platforms: [], ways: {}, sentences: [] },
      })
    },
  )

  it.each([
    [{ users: 'people' }, 'users has to be repositories, visitors or visits'],
    [{ users: undefined }, 'users has to be there'],
    [{ events: { build: 'start' } }, 'events.build has to be an object'],
    [{ events: { build: ['start'] } }, 'events.build has to be an object'],
    [{ events: { build: { start: 'well' } } }, 'events.build.start has to be a list'],
    [{ steps: ['pull', ''] }, 'steps.1 has to be 1 to 200 characters'],
    [{ steps: ['x'.repeat(201)] }, 'steps.0 has to be 1 to 200 characters'],
    [{ steps: [1] }, 'steps.0 has to be 1 to 200 characters'],
    [{ platforms: 'ubuntu' }, 'platforms has to be a list'],
    [{ ways: { terminal: 0 } }, 'ways.terminal has to be how many repositories are expected'],
    [{ ways: { terminal: 1.5 } }, 'ways.terminal has to be how many repositories are expected'],
    [{ ways: 'terminal' }, 'ways has to be an object'],
    [{ sentences: [{ words: 'oops' }] }, 'sentences.0.owner has to be there'],
    [
      { sentences: [{ words: 'oops', owner: 'nobody' }] },
      'sentences.0.owner has to be project or user',
    ],
    [
      { sentences: [{ words: 'oops', owner: 'user', mends: 'x' }] },
      'sentences.0 has an unknown field: mends',
    ],
    [{ colours: [] }, 'it has an unknown field: colours'],
  ])('refuses %j, and names what is wrong', (changes, refused) => {
    expect(read({ ...whole, ...changes })).toEqual({ refused })
  })

  it.each([
    ['null', 'it has to be an object'],
    ['"repositories"', 'it has to be an object'],
    ['[]', 'users has to be there'],
    ['{ users: visits }', 'it has to be JSON'],
    ['', 'it has to be JSON'],
  ])('refuses %j, which is none', (text, refused) => {
    expect(Vocabulary.read(text)).toEqual({ refused })
  })
})
