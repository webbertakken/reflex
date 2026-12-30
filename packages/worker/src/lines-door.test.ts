import { describe, expect, it } from 'vitest'
import { now, open, visit, vocabulary } from './try-door.ts'

const failing = () => Promise.reject(new Error('gone'))

describe('the logs of a project at home', () => {
  const html = { headers: { accept: 'text/html' } }
  const line = { at: now, level: 'error', from: 'api', line: 'connect ECONNREFUSED ::1' }

  it('are read as they were written', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line, { ...line, level: 'info', line: 'up again' }] })

    expect(await ask('/harbour/logs?words=refused')).toEqual([
      200,
      expect.stringContaining('\n2026-12-26T10:00:00.000Z error api: connect ECONNREFUSED ::1\n'),
    ])

    const [status, page] = await ask('/harbour/logs?most=1')
    expect(status).toBe(200)
    expect(page).toMatch(/\n- older lines: \?most=1&olderThan=\d+\n/)
    expect(page).toContain(' info api: up again\n')
    expect(page).not.toContain('REFUSED')
    expect((await ask('/harbour/logs?most=1', html))[1]).toContain('>Older lines</a>')
  })

  it('stand together with those of all projects', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await put(vocabulary, {}, 'tram')
    await post({ ...visit, logs: [line] })
    await post({ ...visit, logs: [{ ...line, line: 'rails are wet' }] }, {}, 'tram')

    const [status, text] = await ask('/_/logs')
    expect(status).toBe(200)
    expect(text).toContain('error harbour api: connect ECONNREFUSED ::1\n')
    expect(text).toContain('error tram api: rails are wet\n')
    const { ask: elsewhere } = open({ atHome: true, broken: { lines: failing } })
    await elsewhere('/harbour', { method: 'PUT', body: JSON.stringify(vocabulary) })
    expect((await elsewhere('/harbour/logs'))[1]).toContain('No answer from harbour')
  })

  it('have a page each, with the lines around it', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line, { ...line, level: 'info', line: 'up again' }] })
    const [, page] = await ask('/harbour/logs', html)
    const [, first] = /href="(\/harbour\/logs\/\d+)\?/.exec(page) ?? []

    const [status, text] = await ask(`${first}`)
    expect(status).toBe(200)
    expect(text).toContain('New. It came this once. Read all of it at `/harbour/errors/1')
    expect(text).toContain('info api: up again')
    expect((await ask(`${first}`, html))[1]).toContain('from the same source')
    expect((await ask(`${first}?around=every`, html))[1]).toContain('from every source')
    expect(await ask(`${first}?line=7`)).toEqual([400, 'it has an unknown field: line'])
    expect(await ask(`${first}`, { method: 'POST' })).toEqual([404, 'There is nothing here.'])
    expect((await ask('/harbour/logs/7'))[0]).toBe(404)
  })

  it('are only read, and only by a question that can be answered', async () => {
    const { put, ask } = open({ atHome: true })
    await put(vocabulary)

    expect(await ask('/harbour/logs?level=loud')).toEqual([
      400,
      'level.0 has to be debug, info, warn or error, with a comma between them',
    ])
    expect(await ask('/tram/logs')).toEqual([404, 'There is nothing here.'])
    expect(await ask('/harbour/logs', { method: 'POST' })).toEqual([404, 'There is nothing here.'])
  })
})

describe('a Reflex at home with keys', () => {
  const line = { at: now, level: 'error', from: 'api', line: 'connect ECONNREFUSED ::1' }
  const headers = { authorization: "Bearer mona's key" }

  it('keeps lines, and shows them to nobody without a key', async () => {
    const { put, post, ask } = open({ keepsLines: true })
    await put(vocabulary)
    await post({ ...visit, logs: [line] }, headers)

    expect(await ask('/mona/harbour/logs')).toEqual([401, 'This takes the key of its makers.'])
    expect(await ask('/mona/harbour/logs', { headers })).toEqual([
      200,
      expect.stringContaining('\n2026-12-26T10:00:00.000Z error api: connect ECONNREFUSED ::1\n'),
    ])
  })
})

// docs/specs/009-sending/messages.md, "What is refused"
describe('lines without a key', () => {
  it.each([
    ['none', {}],
    ['a wrong one', { authorization: 'Bearer of anna' }],
  ])('are refused with %s, and all else is taken', async (_, shown) => {
    const { put, post, ask } = open({ keepsLines: true })
    await put(vocabulary)
    const line = { at: now, level: 'error', from: 'api', line: 'of a stranger' }
    const refused = [400, 'logs takes a key of the account']

    expect(await post({ ...visit, logs: [line] }, shown)).toEqual(refused)
    expect(await post({ ...visit, batch: { of: 'api', number: 9 } }, shown)).toEqual(refused)
    expect(await post(visit, shown)).toEqual([204, ''])
    const headers = { authorization: "Bearer mona's key" }
    const [, read] = await ask('/mona/harbour/logs', { headers })
    expect(read).not.toContain('stranger')
  })
})

const told = (body: unknown) => ({ method: 'PUT', body: JSON.stringify(body) })

describe('what is told of the sources of a project', () => {
  it('is taken at home', async () => {
    const { put, ask } = open({ atHome: true })
    await put(vocabulary)

    expect(await ask('/harbour/sources', told({ lasting: ['api'], folders: ['/code'] }))).toEqual([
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
      expect.stringContaining('Errors in harbour, the last hour.'),
    ])
    expect(text).toContain('`[berths] no room for <num> ships`, from api: 2 times')
    expect(await ask('/harbour/errors', html)).toEqual([
      200,
      expect.stringContaining('<title>Errors in harbour'),
    ])
    expect(await ask('/harbour/errors?as=text&level=warn', html)).toEqual([
      200,
      expect.stringContaining('# No fault is like that.'),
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

const opened = async () => {
  const door = open({ atHome: true })
  await door.put(vocabulary)
  const line = { at: now, level: 'error', from: 'api', line: 'no room for 3 ships' }
  await door.post({
    ...visit,
    logs: [{ ...line, at: now - 5000, level: 'info', line: 'up' }, line],
  })
  return door
}

const does = (choice: string): RequestInit => ({
  method: 'POST',
  body: new URLSearchParams({ does: choice }).toString(),
})

describe('what goes wrong in all projects at home', () => {
  it('stands on one page, whichever of them answers', async () => {
    const { put, post, ask } = open({ atHome: true })
    await put(vocabulary)
    await put(vocabulary, {}, 'tram')
    const line = { at: now, level: 'error', from: 'api', line: 'no room' }
    await post({ ...visit, logs: [line] })

    const [status, text] = await ask('/_/errors')
    expect(status).toBe(200)
    expect(text).toContain('Errors in all projects, the last 24 hours.')
    expect(text).toContain('- harbour 1 error, new: `no room`')
    expect(text).toContain('- open faults by project: harbour 1, tram 0')
    expect((await ask('/harbour/errors'))[1]).toContain('harbour 1, tram 0')
    expect(await ask('/_/errors', { method: 'POST' })).toEqual([404, 'There is nothing here.'])
  })

  it('says so of one that does not answer', async () => {
    const { put, ask } = open({ atHome: true, broken: { errors: failing } })
    await put(vocabulary)

    expect((await ask('/harbour/errors'))[1]).toContain('No answer from harbour')
  })

  it('is nowhere on a hosted one, nor without a project', async () => {
    const headers = { authorization: "Bearer mona's key" }

    expect(await open().ask('/_/errors', { headers })).toEqual([404, 'There is nothing here.'])
    expect(await open({ atHome: true }).ask('/_/errors')).toEqual([404, 'There is nothing here.'])
  })
})

describe('one thing that goes wrong in a project at home', () => {
  const html = { headers: { accept: 'text/html' } }
  const at = '/harbour/errors/1'
  it('has a page and a text, with the lines around the one it shows', async () => {
    const { ask } = await opened()

    const [status, text] = await ask(`${at}?within=7d`)
    expect(status).toBe(200)
    expect(text).toContain('# Fault 1 in harbour: `no room for <num> ships`')
    expect(text).toMatch(/ info api: up\n/)
    expect((await ask(at, html))[1]).toContain('Before and after it, from the same source')
    expect((await ask(`${at}?line=first&around=every`))[1]).toContain('of every source')
  })

  it('takes what a person says of it, and goes back to where they were', async () => {
    const { ask, door } = await opened()

    expect(await ask(at, does('resolve'))).toEqual([
      200,
      'It is over, until a line of it comes again.',
    ])
    expect((await ask(at))[1]).toContain('error, resolved, from api.')
    expect(await ask(at, does('ignore'))).toEqual([
      409,
      'Nothing changed: it is resolved, so nobody can ignore it.',
    ])

    const referer = `http://localhost:8787${at}?within=7d`
    const from = { accept: 'text/html', referer }
    const there = await door(
      new Request(new URL(at, referer), { ...does('unresolve'), headers: from }),
    )
    expect([there.status, there.headers.get('location')]).toEqual([303, `${at}?within=7d`])
  })

  it('takes nothing else, and is not there without a line', async () => {
    const { ask } = await opened()

    expect(await ask(at, does('repair'))).toEqual([
      400,
      'does has to be resolve, unresolve, ignore, unignore, investigate, undo or choose',
    ])
    expect(await ask('/harbour/errors/2', does('resolve'))).toEqual([
      409,
      'Nothing changed: there is no fault with this number.',
    ])
    expect(await ask(at, { method: 'PUT' })).toEqual([405, 'This takes what becomes of a fault.'])
    expect(await ask(`${at}?line=last`)).toEqual([
      400,
      'line has to be the number of a line, or first',
    ])
    expect(await ask('/harbour/errors/2')).toEqual([404, 'There is nothing here.'])
    expect(await ask('/tram/errors/1')).toEqual([404, 'There is nothing here.'])
  })
})
