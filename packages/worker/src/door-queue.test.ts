import { describe, expect, it } from 'vitest'
import { mona as key, open, visit, vocabulary } from './try-door.ts'

const agent = 'mender-1'

/** A door behind which two problems and a why wait for an agent. */
const withQueue = async () => {
  const door = open()
  await door.put(vocabulary, key)
  await door.post({ ...visit, errors: [{ step: 'pull' }] })
  const decide = (at: string, does: string) =>
    door.ask(`/mona/harbour/${at}`, { method: 'POST', body: `does=${does}`, headers: key })
  await decide('1', 'repair')
  await decide('1/errors', 'why')

  const act = (at: string, does: object, headers: HeadersInit = key) =>
    door.ask(`/mona/harbour/queue/${at}`, {
      method: 'POST',
      body: JSON.stringify({ agent, ...does }),
      headers,
    })
  const read = (path: string) => door.ask(path, { headers: key })
  return { ...door, act, decide, read }
}

// docs/specs/008-tasks/tasks.md, "The way in for agents"
describe('the queue', () => {
  it('is a text with what is open in one project, or in all of them', async () => {
    const { read, act, enlist } = await withQueue()
    await act('1', { does: 'take' })

    const [status, text] = await read('/queue')
    expect(status).toBe(200)
    expect(text).toContain('# One task can be taken.')
    expect(text).toContain('- mona/harbour/1/errors, waiting: Why 1 error?')
    expect(text).toContain('- mona/harbour/1, in hand: Something went wrong in the step "pull".')
    expect(await read('/mona/harbour/queue')).toEqual([200, text])

    enlist('tram')
    expect((await read('/queue'))[1]).toContain('mona/tram did not answer')
    expect((await read('/mona/harbour/queue'))[1]).not.toContain('tram')
  })

  it('is a list for a program that asks for JSON', async () => {
    const { ask, act } = await withQueue()
    const headers = { ...key, accept: 'application/json' }
    const listed = async () => {
      const [status, text] = await ask('/mona/harbour/queue', { headers })
      const list: unknown = JSON.parse(text)
      return [status, list]
    }
    await act('1', { does: 'take' })
    await act('1', { does: 'give back', why: 'I may not.' })

    expect(await listed()).toEqual([
      200,
      [
        { task: 'mona/harbour/1', asks: 'repair', isGivenBack: true },
        { task: 'mona/harbour/1/errors', asks: 'why', isGivenBack: false },
      ],
    ])
    await act('1', { does: 'take' })
    await act('1/errors', { does: 'take' })
    expect(await listed()).toEqual([202, []])
  })

  it('is at its own address alone', async () => {
    const { read } = await withQueue()

    for (const path of ['/mona/harbour/queues', '/mona/harbour/1/queue', '/mona/harbour/a-queue']) {
      expect(await read(path)).toEqual([404, 'There is nothing here.'])
    }
  })

  it('is a 202 for as long as nothing can be taken', async () => {
    const { act, read } = await withQueue()
    await act('1', { does: 'take' })
    expect(await read('/queue')).toHaveProperty('0', 200)

    await act('1/errors', { does: 'take' })
    expect(await read('/queue')).toEqual([202, expect.stringContaining('# No tasks can be taken.')])
  })

  it('is for the makers alone, and only ever read', async () => {
    const { ask, read, projects } = await withQueue()

    expect(await ask('/queue')).toHaveProperty('0', 401)
    expect(await ask('/mona/harbour/queue')).toHaveProperty('0', 401)
    expect(await read('/mona/tram/queue')).toEqual([404, 'There is no such project here.'])
    expect(projects.size).toBe(1)
    for (const path of ['/queue', '/mona/harbour/queue']) {
      expect(await ask(path, { method: 'PUT', body: '{}', headers: key })).toEqual([
        405,
        'The queue is only read here.',
      ])
    }
  })
})

describe('a task on the queue', () => {
  it('is repaired by the agent that took it', async () => {
    const { act, read, logged } = await withQueue()

    expect(await act('1', { does: 'take' })).toEqual([
      200,
      expect.stringMatching(/^mona\/harbour\/1 is/),
    ])
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'an agent said: take',
      project: 'mona/harbour',
    })
    expect(await act('1', { does: 'done', version: '4.8.2' })).toHaveProperty('0', 200)
    expect((await read('/mona/harbour/1'))[1]).toContain(
      'mender-1 said that it is repaired in 4.8.2.',
    )
  })

  it('answers a why where that was asked', async () => {
    const { act, read } = await withQueue()
    await act('1/errors', { does: 'take' })

    expect(await act('1/errors', { does: 'answer', words: 'It grew.' })).toEqual([
      200,
      'Your answer stands at mona/harbour/1/errors.',
    ])
    expect((await read('/mona/harbour/1/errors'))[1]).toContain('- said: "It grew." by mender-1')
  })

  it('waits for a person who has to choose, and says what they chose', async () => {
    const { act, ask } = await withQueue()
    await act('1', { does: 'take' })
    const question = { does: 'ask', words: 'Which?', choices: ['Ours', 'Theirs'], pick: 0 }

    expect(await act('1', question)).toHaveProperty('0', 202)
    expect(await act('1', { does: 'alive' })).toHaveProperty('0', 202)
    const chosen = { method: 'POST', body: 'does=choose&choice=1', headers: key }
    expect(await ask('/mona/harbour/1', chosen)).toHaveProperty('0', 200)
    expect(await act('1', { does: 'alive' })).toEqual([
      200,
      expect.stringMatching(/^Somebody chose "Theirs"\./),
    ])
  })

  it('stays as it is when another agent has it, and that is written down', async () => {
    const { act, logged } = await withQueue()
    await act('1', { does: 'take' })

    expect(await act('1', { does: 'take', agent: 'mender-2' })).toEqual([
      409,
      'Nothing changed: another agent has it.',
    ])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'an agent said: take',
      project: 'mona/harbour',
      why: 'another agent has it',
    })
  })

  // An agent is no person, and a person no agent.
  it('is chosen for by nobody here, and taken by nobody on a page', async () => {
    const { act, decide } = await withQueue()

    expect(await act('1', { does: 'take back' })).toHaveProperty('0', 400)
    expect(await decide('1', 'take')).toHaveProperty('0', 400)
  })

  it('is at an address of its own, for the makers alone', async () => {
    const { act, ask, read } = await withQueue()

    expect(await act('1', { does: 'take' }, {})).toHaveProperty('0', 401)
    expect(await act('nowhere', { does: 'take' })).toEqual([404, 'There is nothing here.'])
    expect(await act('9', { does: 'take' })).toEqual([
      409,
      'Nothing changed: there is no problem 9.',
    ])
    expect(await read('/mona/harbour/queue/1')).toEqual([
      405,
      'This takes what an agent does. Read it at /mona/harbour/1.',
    ])
    const take = { method: 'POST', body: `{"does":"take","agent":"${agent}"}`, headers: key }
    expect(await ask('/mona/tram/queue/1', take)).toEqual([404, 'There is no such project here.'])
  })

  it('takes 4,000 characters of an agent, however they are written, and no endless text', async () => {
    const { act, ask } = await withQueue()
    await act('1/errors', { does: 'take' })
    const answer = JSON.stringify({ does: 'answer', agent, words: '\u{e9}'.repeat(4000) })
    const send = (body: string) =>
      ask('/mona/harbour/queue/1/errors', { method: 'POST', body, headers: key })

    expect(await send(answer + ' '.repeat(32 * 1024))).toEqual([413, 'This takes at most 32 KB.'])
    const escaped = answer.replaceAll('\u{e9}', String.raw`\u00e9`)
    expect(await send(escaped)).toHaveProperty('0', 200)
  })
})
