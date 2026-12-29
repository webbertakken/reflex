import { describe, expect, it } from 'vitest'
import { now, open, visit, vocabulary } from './try-door.ts'

describe('the logs of a project at home', () => {
  const line = { at: now, level: 'error', from: 'api', line: 'connect ECONNREFUSED ::1' }

  it('are read as they were written', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line, { ...line, level: 'info', line: 'up again' }] })

    expect(await ask('/harbour/logs?words=refused')).toEqual([
      200,
      '2026-12-26T10:00:00.000Z error api: connect ECONNREFUSED ::1\n',
    ])

    const [status, page] = await ask('/harbour/logs?most=1')
    expect(status).toBe(200)
    expect(page).toMatch(/^Older lines: \?most=1&olderThan=\d+\n.* info api: up again\n$/)
  })

  it('are only read, and only by a question that can be answered', async () => {
    const { put, ask } = open({ atHome: true })
    await put(vocabulary)

    expect(await ask('/harbour/logs?level=loud')).toEqual([
      400,
      'level.0 has to be debug, info, warn or error, with a comma between them',
    ])
    expect(await ask('/tram/logs')).toEqual([404, 'There is no such project here.'])
    expect(await ask('/harbour/logs', { method: 'POST' })).toEqual([404, 'There is nothing here.'])
  })
})

describe('a Reflex at home with keys', () => {
  const line = { at: now, level: 'error', from: 'api', line: 'connect ECONNREFUSED ::1' }
  const headers = { authorization: "Bearer mona's key" }

  it('keeps lines, and shows them to nobody without a key', async () => {
    const { put, post, ask } = open({ keepsLines: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line] })

    expect(await ask('/mona/harbour/logs')).toEqual([401, 'This takes the key of its makers.'])
    expect(await ask('/mona/harbour/logs', { headers })).toEqual([
      200,
      '2026-12-26T10:00:00.000Z error api: connect ECONNREFUSED ::1\n',
    ])
  })
})

const told = (body: unknown) => ({ method: 'PUT', body: JSON.stringify(body) })

describe('what is told of the sources of a project', () => {
  it('is taken at home', async () => {
    const { put, ask } = open({ atHome: true })
    await put(vocabulary)

    expect(await ask('/harbour/sources', told({ lasting: ['api'], folder: '/code' }))).toEqual([
      204,
      '',
    ])
    expect(await ask('/harbour/sources', told({ lasting: 'api' }))).toEqual([
      400,
      expect.stringContaining('lasting has to be'),
    ])
    expect(await ask('/tram/sources', told({}))).toEqual([404, 'There is no such project here.'])
    expect(await ask('/harbour/sources')).toEqual([405, 'This takes which sources are lasting.'])
    const [status] = await ask('/harbour/sources', told({ lasting: 'x'.repeat(1024 * 1024) }))
    expect(status).toBe(413)
  })

  it('needs a key where one is asked for, and is nothing where no lines are kept', async () => {
    const [withKeys, hosted] = [open({ keepsLines: true }), open()]
    await withKeys.put(vocabulary)
    await hosted.put(vocabulary)
    const headers = { authorization: "Bearer mona's key" }

    expect(await withKeys.ask('/mona/harbour/sources', told({}))).toEqual([
      401,
      'This takes the key of its makers.',
    ])
    expect(await withKeys.ask('/mona/harbour/sources', { ...told({}), headers })).toEqual([204, ''])
    expect(await hosted.ask('/mona/harbour/sources', { ...told({}), headers })).toEqual([
      404,
      'There is nothing here.',
    ])
  })
})

describe('the errors of a project at home', () => {
  const line = { at: now, level: 'error', from: 'api', line: '[berths] no room for 3 ships' }

  it('are a page for a person, and a text for whoever else asks', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line, { ...line, line: '[berths] no room for 5 ships' }] })
    const html = { headers: { accept: 'text/html' } }

    const [status, text] = await ask('/harbour/errors?within=1h')
    expect([status, text]).toEqual([
      200,
      expect.stringContaining('# Errors in harbour, the last hour'),
    ])
    expect(text).toContain('`[berths] no room for <num> ships` at berths, from api: 2 times')
    expect(await ask('/harbour/errors', html)).toEqual([
      200,
      expect.stringContaining('<title>Errors in harbour'),
    ])
    expect(await ask('/harbour/errors?as=text&level=warn', html)).toEqual([
      200,
      expect.stringContaining('is like that.'),
    ])
  })

  it('are only read, by a question that can be answered, of a project that is there', async () => {
    const { put, ask } = open({ atHome: true })
    await put(vocabulary)

    expect(await ask('/harbour/errors?within=2h')).toEqual([
      400,
      'within has to be 15m, 1h, 24h, 7d or 30d',
    ])
    expect(await ask('/harbour/errors', { method: 'POST' })).toEqual([
      404,
      'There is nothing here.',
    ])
    expect(await ask('/tram/errors')).toEqual([404, 'There is nothing here.'])
  })

  it('are nowhere on a hosted one', async () => {
    const { put, ask } = open()
    await put(vocabulary)
    const headers = { authorization: "Bearer mona's key" }

    expect(await ask('/mona/harbour/errors', { headers })).toEqual([404, 'There is nothing here.'])
  })
})
