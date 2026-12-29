import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const opened = {
  events: [['page', 'open']],
  name: 'Pages opened',
  means: 'Somebody opened a page.',
}

/** A Reflex that knows mona/harbour, and is handed these names. */
const handOver = async (body: string, init: RequestInit = {}, path = '/mona/harbour/names') => {
  const reflex = open()
  await reflex.put({ ...vocabulary, events: { page: { open: [], close: [], print: [] } } })
  const answer = await reflex.ask(path, { method: 'PUT', body, headers: mona, ...init })
  return { ...reflex, answer }
}

// docs/specs/006-counting/names.md, "How it reaches Reflex"
describe('the names of events', () => {
  it('are kept, and those without one are told', async () => {
    const { answer, logged, projects, ask } = await handOver(JSON.stringify({ names: [opened] }))

    expect(answer).toEqual([200, 'Events without a name: 2 of 3, such as page, close.'])
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'the events of a project were named',
      project: 'mona/harbour',
    })
    expect(projects.size).toBe(1)

    const events = ['open', 'close', 'print'].map((action) => ['page', action])
    const body = JSON.stringify({ names: [{ ...opened, events }] })
    expect(await ask('/mona/harbour/names', { method: 'PUT', body, headers: mona })).toEqual([
      200,
      'Each of its 3 events has a name.',
    ])
  })

  it('are refused where one stands for nothing, and the log repeats none of it', async () => {
    const names = [{ ...opened, events: [['page', 'shut']] }]
    const { answer, logged } = await handOver(JSON.stringify({ names }))

    expect(answer).toEqual([400, 'names.0: page, shut is no event of the vocabulary'])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'names of events were refused',
      project: 'mona/harbour',
    })
  })

  it.each([
    ['without a key', { headers: {} }, '/mona/harbour/names', 401],
    [
      'with the key of others',
      { headers: { authorization: 'Bearer x' } },
      '/mona/harbour/names',
      401,
    ],
    ['for a project that is not there', {}, '/mona/tram/names', 404],
    ['by another way', { method: 'POST' }, '/mona/harbour/names', 405],
  ])('are not taken %s', async (_, init, path, status) => {
    const { answer } = await handOver(JSON.stringify({ names: [opened] }), init, path)

    expect(answer[0]).toBe(status)
  })

  it('are at most 1 MB', async () => {
    const { answer } = await handOver('{}'.padEnd(1024 * 1024 + 1))

    expect(answer).toEqual([413, 'This takes at most 1024 KB.'])
  })
})
