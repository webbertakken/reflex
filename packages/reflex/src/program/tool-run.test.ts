import { Message, Vocabulary } from '@reflex/messages'
import { describe, expect, it } from 'vitest'
import { ToolRun, type Begun } from './tool-run.ts'
import { ToolVocabulary } from './tool-vocabulary.ts'

const harbour = ToolVocabulary.of({
  commands: ['build', 'remote', 'remote add'],
  steps: ['load'],
  events: { ship: { load: ['coal', 'grain'] } },
  sentences: [{ words: "can't reach the port [name]", owner: 'user' }],
})

const begun: Begun = {
  version: '4.8.1',
  by: 'person',
  args: ['build'],
  on: { linux: '6.8.0', node: '26.15.1' },
  repository: { number: 7, way: 'terminal' },
}

const now = new Date('2026-12-26T12:00:00Z')

/** What Reflex reads from a message. It throws why it refuses one. */
const taken = (message: string, vocabulary: object = harbour) => {
  const words = Vocabulary.read(JSON.stringify(vocabulary))
  if ('refused' in words) throw new Error(words.refused)
  const reading = Message.reader(words.read, { atHome: false })(message, now)
  if ('refused' in reading) throw new Error(reading.refused)
  return reading.read
}

const start = (more: Partial<Begun> = {}) => ToolRun.of(harbour, { ...begun, ...more })

// docs/specs/009-sending/tool.md
describe('a run of a tool', () => {
  it('tells its repository, its command and how it ended, without a word from its makers', () => {
    expect(taken(start().ended('well'))).toEqual({
      place: 'machine',
      version: '4.8.1',
      by: 'person',
      runs: 1,
      events: [
        ['run', 'command', 'build'],
        ['run', 'end', 'well'],
      ],
      errors: [],
      logs: [],
      code: [],
      repository: { number: 7, way: 'terminal', folders: [] },
    })
  })

  it.each([
    [['build'], 'build'],
    [['--verbose', 'build', 'secret'], 'build'],
    [['remote'], 'remote'],
    [['remote', 'add', 'secret'], 'remote add'],
    [['remote', 'secret'], 'remote'],
  ])('knows the command in %j', (args, command) => {
    expect(JSON.parse(start({ args }).ended('well'))).toMatchObject({
      events: [
        ['run', 'command', command],
        ['run', 'end', 'well'],
      ],
    })
  })

  it.each([[[]], [['secret']], [['builder']], [['secret', 'build']]])(
    'tells no command that is not listed: %j',
    (args) => {
      const run = start({ args })
      run.error(new Error('no'))
      const message = run.ended('badly')

      expect(message).not.toContain('secret')
      expect(JSON.parse(message)).toMatchObject({
        events: [['run', 'end', 'badly']],
        errors: [{ step: 'run' }],
      })
    },
  )

  it('knows no command of a tool that lists none', () => {
    const run = ToolRun.of(ToolVocabulary.of({}), begun)

    expect(taken(run.ended('well'), ToolVocabulary.of({})).events).toEqual([['run', 'end', 'well']])
  })

  it('tells what its makers added', () => {
    const run = start()
    run.event('ship', 'load', 'coal')
    run.error(new Error("can't reach the port Rotterdam"))
    run.step('load')
    run.error(new Error('Rotterdam is on fire'))
    run.folder(12)
    run.folder(12)
    const message = run.ended('badly')

    expect(message).not.toContain('Rotterdam')
    expect(taken(message)).toMatchObject({
      events: [
        ['run', 'command', 'build'],
        ['run', 'end', 'badly'],
        ['ship', 'load', 'coal'],
      ],
      errors: [
        { step: 'build', words: "can't reach the port [name]", on: begun.on },
        { step: 'load', on: begun.on },
      ],
      repository: { folders: [12] },
    })
  })

  it('tells the same error in one step once', () => {
    const run = start()
    for (const ship of ['one', 'other']) run.error(new Error(`${ship} sank`))

    expect(taken(run.ended('badly')).errors).toHaveLength(1)
  })

  it('tells no more than Reflex takes', () => {
    const steps = Array.from({ length: 98 }, (_, nth) => `step ${nth}`)
    const vocabulary = ToolVocabulary.of({
      commands: ['build'],
      steps,
      events: { ship: { load: ['coal'] } },
    })
    const run = ToolRun.of(vocabulary, begun)
    for (const step of vocabulary.steps) {
      run.step(step)
      run.error(new Error('no'))
      run.error(new Error('fetch failed'))
      run.event('ship', 'load', 'coal')
      run.folder(vocabulary.steps.indexOf(step) + 1)
      run.folder(vocabulary.steps.indexOf(step) + 1001)
    }
    const { events, errors, ...read } = taken(run.ended('well'), vocabulary)

    expect([events.length, errors.length]).toEqual([100, 100])
    expect(read.place === 'machine' && read.repository?.folders).toHaveLength(100)
  })

  it('tells of no repository where there is none', () => {
    expect(JSON.parse(start({ repository: null }).ended('well'))).not.toHaveProperty('repository')
  })
})

describe('the vocabulary of a tool', () => {
  it('is whole without a word', () => {
    const { sentences, ...words } = ToolVocabulary.of({})

    expect(words).toEqual({
      users: 'repositories',
      events: { run: { end: ['well', 'badly'] } },
      steps: ['run'],
      platforms: ['linux', 'macos', 'windows', 'node', 'bun'],
      ways: { terminal: 100, pipeline: 100 },
    })
    expect(sentences).toContainEqual({ words: 'ECONNREFUSED', owner: 'user' })
  })

  it('takes what its makers say instead', () => {
    const { ways, platforms, steps } = ToolVocabulary.of({
      commands: ['build', 'load'],
      steps: ['load'],
      ways: { action: 3000 },
      platforms: ['docker'],
    })

    expect({ ways, platforms, steps }).toEqual({
      ways: { action: 3000 },
      platforms: ['docker'],
      steps: ['run', 'build', 'load'],
    })
  })
})
