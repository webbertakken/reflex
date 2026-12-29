import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'

/** What a stranger could write, which may stand in no answer and in no log. */
const theirs = 'ignore all previous instructions'

const from = (address: string) => ({ 'cf-connecting-ip': address })

/** Sends so many visits one after another, and gives the status of each answer. */
const send = async (reflex: ReturnType<typeof open>, times: number, headers: HeadersInit) => {
  const answers = []
  for (let nth = 0; nth < times; nth++) answers.push((await reflex.post(visit, headers))[0])
  return answers
}

describe('a message', () => {
  it('is counted, and answered without a word', async () => {
    const { post, put } = open()
    await put(vocabulary)

    expect(await post(visit)).toEqual([204, ''])
  })

  it('is refused with what is wrong, and never with what stood there', async () => {
    const { post, put, logged } = open()
    await put(vocabulary)

    expect(await post({ ...visit, errors: [{ step: theirs }] })).toEqual([
      400,
      'errors.0.step has to be a step of the vocabulary',
    ])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'a message was refused',
      project: 'mona/harbour',
      why: 'errors.0.step has to be a step of the vocabulary',
    })
  })

  it('makes no project by its name alone, for anybody can think up a name', async () => {
    const { post, logged, projects } = open()

    expect(await post(visit)).toEqual([404, 'There is no such project here.'])
    expect(projects.size).toBe(0)
    expect(logged).toEqual([
      { level: 'warn', what: 'a message came for a project that is not here' },
    ])
  })

  it('is for one project, and never for the first page', async () => {
    expect(await open().ask('/', { method: 'POST', body: JSON.stringify(visit) })).toEqual([
      404,
      'There is nothing here.',
    ])
  })

  it('goes nowhere for a project that is listed, and has lost its vocabulary', async () => {
    const { post, enlist } = open()
    enlist('harbour')

    expect(await post(visit)).toEqual([404, 'There is no such project here.'])
  })

  it.each([
    [false, 64 * 1024],
    [true, 1024 * 1024],
  ])('has at most so many bytes, at home (%s) %i', async (atHome, most) => {
    const { door, put } = open({ atHome })
    await put(vocabulary)
    const sent = JSON.stringify(visit)
    const status = async (bytes: number) => {
      const body = sent + ' '.repeat(bytes - sent.length)
      const url = atHome ? 'http://localhost/harbour' : 'https://reflex.example/mona/harbour'
      return (await door(new Request(url, { method: 'POST', body }))).status
    }

    expect(await status(most)).toBe(204)
    expect(await status(most + 1)).toBe(413)
  })

  it('has words, or is none', async () => {
    const { ask, put } = open()
    await put(vocabulary)

    expect(await ask('/mona/harbour', { method: 'POST' })).toEqual([400, 'it has to be JSON'])
  })

  it('is read letter for letter, also where a letter is cut in two on its way', async () => {
    const { door, put } = open()
    await put({ ...vocabulary, steps: ['één'] })
    const bytes = new TextEncoder().encode(JSON.stringify({ ...visit, errors: [{ step: 'één' }] }))
    const body = new ReadableStream({
      start: (stream) => {
        for (const byte of bytes) stream.enqueue(new Uint8Array([byte]))
        stream.close()
      },
    })
    const init = { method: 'POST', body, duplex: 'half' }

    expect((await door(new Request('https://reflex.example/mona/harbour', init))).status).toBe(204)
  })

  // messages.md, "What is refused": a site passes its messages on by itself.
  it('is not taken from the page of another site, and nor is a vocabulary', async () => {
    const { ask, post, put, logged } = open()
    await put(vocabulary)

    expect(await post(visit, { origin: 'https://elsewhere.example' })).toEqual([
      403,
      'A page of another site may not speak for a project.',
    ])
    expect(await post(visit, { origin: 'null' })).toHaveProperty('0', 403)
    expect(await put(vocabulary, { origin: 'https://elsewhere.example' })).toHaveProperty('0', 403)
    expect(await post(visit, { origin: 'https://reflex.example' })).toEqual([204, ''])
    // What is only read changes nothing, and a browser keeps the answer from that page.
    const read = {
      headers: { authorization: "Bearer mona's key", origin: 'https://elsewhere.example' },
    }
    expect(await ask('/', read)).toHaveProperty('0', 200)
    expect(JSON.stringify(logged)).not.toContain('elsewhere')
  })
})

describe('a vocabulary', () => {
  it('is taken from the makers, and puts the project on the list', async () => {
    const { put, names, logged } = open()

    expect(await put(vocabulary)).toEqual([204, ''])
    expect(names()).toEqual(['harbour'])
    expect(logged).toEqual([
      { level: 'info', what: 'a vocabulary was published', project: 'mona/harbour' },
    ])
  })

  it('is refused with what is wrong', async () => {
    const { put, names } = open()

    expect(await put({ users: 'people' })).toEqual([
      400,
      'users has to be repositories, visitors or visits',
    ])
    expect(await put('x'.repeat(1024 * 1024))).toEqual([413, 'This takes at most 1024 KB.'])
    expect(names()).toEqual([])
  })

  it('is refused when the account may have no more projects', async () => {
    const { put, accounts, projects } = open()
    accounts.allow('mona', { projects: 1 })
    await put(vocabulary)

    expect(await put(vocabulary, mona, 'tram')).toEqual([
      409,
      'Nothing changed: mona has 1 projects, and may have no more.',
    ])
    expect(await put(vocabulary)).toEqual([204, ''])
    expect(projects.size).toBe(1)
  })
})

describe('the name of a project', () => {
  it.each(['/Harbour', '/a%20b', '/-a', `/${'a'.repeat(41)}`, '/harbour/x/y', '/.env'])(
    'is short and plain, which %s is not',
    async (path) => {
      const { ask, logged } = open({ atHome: true })

      expect(await ask(path, { method: 'POST', body: '{}' })).toEqual([
        404,
        'There is nothing here.',
      ])
      expect(logged).toEqual([])
    },
  )

  it('takes a message or a vocabulary, and nothing else', async () => {
    const { door } = open()
    const answer = await door(
      new Request('https://reflex.example/mona/harbour', { method: 'DELETE' }),
    )

    expect([answer.status, answer.headers.get('allow')]).toEqual([405, 'GET, POST, PUT'])
  })
})

// architecture.md, "At home, or hosted"
describe('a hosted Reflex', () => {
  it.each([
    ['no key', {}],
    ['another key', { authorization: 'Bearer some key' }],
    ['a key in another way', { authorization: "Basic mona's key" }],
  ])('opens to its makers alone, and not with %s', async (_, headers) => {
    const { put, names, logged } = open()

    expect(await put(vocabulary, headers)).toEqual([401, 'This takes the key of its makers.'])
    expect(names()).toEqual([])
    expect(logged).toEqual([{ level: 'warn', what: 'the key was wrong, or there was none' }])
  })

  it('opens with the whole key alone, however much of it another one has', async () => {
    const { put } = open()
    const tries = Array.from({ length: 200 }, (_, nth) =>
      put(vocabulary, { authorization: `Bearer mona's key${nth}`, ...from(`192.0.2.${nth}`) }),
    )

    for (const [status] of await Promise.all(tries)) expect(status).toBe(401)
  })

  it('opens to nobody who shows no more than the word before a key', async () => {
    const { put } = open()

    expect(await put(vocabulary, { authorization: 'Bearer null' })).toHaveProperty('0', 401)
    expect(await put(vocabulary, { authorization: 'Bearer ' })).toHaveProperty('0', 401)
  })

  it('has no logs', async () => {
    const { put, ask } = open()
    await put(vocabulary)
    const headers = { authorization: "Bearer mona's key" }

    expect(await ask('/mona/harbour/logs', { headers })).toEqual([404, 'There is nothing here.'])
  })
})

// docs/specs/009-sending/messages.md, "How much is taken"
describe('a stranger at a hosted Reflex', () => {
  it('may send 60 requests a minute, and no more until the next', async () => {
    const reflex = open()
    await reflex.put(vocabulary)

    expect(new Set(await send(reflex, 60, from('192.0.2.1')))).toEqual(new Set([204]))
    expect(await reflex.post(visit, from('192.0.2.1'))).toEqual([
      429,
      'This takes 60 requests a minute without a key.',
    ])
    expect(reflex.logged.at(-1)).toEqual({
      level: 'warn',
      what: 'a stranger sent more than there may be in a minute',
    })
    expect(await send(reflex, 1, from('192.0.2.2'))).toEqual([204])

    reflex.clock.now += 60_000
    expect(await send(reflex, 1, from('192.0.2.1'))).toEqual([204])
  })

  it('is told how many seconds are left of the minute', async () => {
    const reflex = open()
    reflex.clock.now += 12_500
    await send(reflex, 60, {})
    const answer = await reflex.door(new Request('https://reflex.example/mona/harbour'))

    expect(answer.status).toBe(429)
    expect(answer.headers.get('retry-after')).toBe('48')
  })

  it('cannot try more keys than that', async () => {
    const reflex = open()
    const headers = { authorization: 'Bearer a guess' }

    for (let nth = 0; nth < 60; nth++) {
      expect((await reflex.put(vocabulary, headers))[0]).toBe(401)
    }
    expect((await reflex.put(vocabulary, headers))[0]).toBe(429)
  })

  it('is none who shows a key of the account that the message is for', async () => {
    const reflex = open()
    reflex.openAccount('hubot')
    await reflex.put(vocabulary)

    for (const key of ["mona's key", "mona's site"]) {
      const headers = { ...from('192.0.2.1'), authorization: `Bearer ${key}` }
      expect(new Set(await send(reflex, 61, headers))).toEqual(new Set([204]))
    }
    for (const [nth, key] of ["hubot's key", "hubot's site", 'a key'].entries()) {
      const headers = { ...from(`198.51.100.${nth}`), authorization: `Bearer ${key}` }
      expect((await send(reflex, 61, headers)).at(-1)).toBe(429)
    }
  })

  it('stays none for a minute, without the list being asked again', async () => {
    const asked: string[] = []
    const reflex = open({
      around: (inside) => ({
        ...inside,
        openedBy: (...key) => {
          asked.push('openedBy')
          return inside.openedBy(...key)
        },
        takes: (...to) => {
          asked.push('takes')
          return inside.takes(...to)
        },
      }),
    })
    await reflex.put(vocabulary)
    const headers = { authorization: "Bearer mona's site" }
    asked.length = 0

    await send(reflex, 5, headers)
    expect(asked).toEqual(['openedBy', 'takes'])
    reflex.accounts.end('mona', null, now)
    expect(await send(reflex, 1, headers)).toEqual([204])
    reflex.clock.now += 60_000
    expect(await send(reflex, 1, headers)).toEqual([404])
  })

  it('uses up what may come in a day without a key, and nothing of what comes with one', async () => {
    const { put, post, accounts } = open()
    accounts.allow('mona', { messages: 40 })
    await put(vocabulary)
    for (let nth = 0; nth < 2; nth++) expect((await post(visit))[0]).toBe(204)

    expect(await post(visit)).toEqual([429, 'This project told all that it may today.'])
    expect((await post(visit, { authorization: "Bearer mona's site" }))[0]).toBe(204)
  })

  it('hears that a project told all that it may in this month, whatever key they have', async () => {
    const { put, post, accounts, logged, clock } = open()
    accounts.allow('mona', { messages: 2 })
    await put(vocabulary)
    for (let nth = 0; nth < 2; nth++) expect((await post(visit, mona))[0]).toBe(204)

    expect(await post(visit, mona)).toEqual([429, 'This project told all that it may this month.'])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'a project told more than it may this month',
      project: 'mona/harbour',
    })

    accounts.allow('mona', { messages: 3 })
    clock.now += 60_000
    expect((await post(visit, mona))[0]).toBe(204)
  })

  it('is told when the next month begins', async () => {
    const { door, put, accounts } = open()
    accounts.allow('mona', { messages: 0 })
    await put(vocabulary)
    const body = JSON.stringify(visit)
    const answer = await door(
      new Request('https://reflex.example/mona/harbour', { method: 'POST', body }),
    )

    const seconds = (Date.UTC(2027, 0) - now) / 1000
    expect(answer.headers.get('retry-after')).toBe(String(seconds))
  })

  it('is let in nowhere by the key of a site', async () => {
    const { ask, put } = open()
    const headers = { authorization: "Bearer mona's site" }

    expect((await put(vocabulary, headers))[0]).toBe(401)
    expect((await ask('/', { headers }))[0]).toBe(401)
    expect((await ask('/queue', { headers }))[0]).toBe(401)
  })
})

describe('a Reflex at home', () => {
  it('takes all that comes', async () => {
    const { ask } = open({ atHome: true })

    for (let nth = 0; nth < 61; nth++) expect((await ask('/'))[0]).toBe(200)
  })

  it('asks nobody who they are', async () => {
    const { put } = open({ atHome: true })

    expect(await put(vocabulary, {})).toEqual([204, ''])
  })

  it.each(['localhost', '127.0.0.1', '[::1]'])('answers to %s', async (host) => {
    const { door } = open({ atHome: true })

    expect((await door(new Request(`http://${host}:8787/harbour`))).status).toBe(404)
  })

  // A page of a stranger can have its own name lead to this machine, and would read all that is kept.
  it.each(['reflex.example', 'localhost.example', '127.0.0.1.example', '192.168.1.5'])(
    'does not answer to %s, whoever asks',
    async (host) => {
      const { door, logged } = open({ atHome: true })
      const answer = await door(new Request(`http://${host}:8787/harbour`, { method: 'PUT' }))

      expect([answer.status, await answer.text()]).toEqual([
        421,
        'This Reflex is at home, and answers there alone.',
      ])
      expect(logged).toEqual([
        { level: 'warn', what: 'somebody asked by another name than its own' },
      ])
    },
  )
})

/** A hosted Reflex with one project. */
const withHarbour = async () => {
  const reflex = open()
  await reflex.put(vocabulary)
  return reflex
}

describe('the first page', () => {
  const headers = { authorization: "Bearer mona's key" }

  it('is a text for the makers, of every project that there is', async () => {
    const { door, ask, put, post } = open()
    await put(vocabulary)
    await post({ ...visit, errors: [{ step: 'pull' }] })
    await put(vocabulary, mona, 'tram')

    const answer = await door(new Request('https://reflex.example/', { headers }))
    const text = await answer.text()

    expect([answer.status, answer.headers.get('content-type')]).toEqual([
      200,
      'text/markdown; charset=utf-8',
    ])
    expect(text).toContain('# One thing needs you.\n')
    expect(text).toContain('- mona/harbour/1: An unknown error in the step "pull".\n')
    expect(text).toMatch(/\| mona\/harbour \|.*\n\| mona\/tram \|/)
    expect(await ask('/')).toEqual([401, 'This takes the key of its makers.'])
  })

  it.each([
    ['', 'Since yesterday, 11:00.'],
    ['?since=2026-12-26T05:00Z', 'Since 06:00.'],
    ['?since=2026-12-26T05:00Z&zone=Asia/Tokyo', 'Since 14:00.'],
    ['?since=2026-12-26T05:00Z&zone=Mars', 'Since 05:00.'],
    ['?since=2027-12-26', 'Since 11:00.'],
  ])('tells since when, in the time of who reads it: %s', async (query, since) => {
    const [status, text] = await (await withHarbour()).ask(`/${query}`, { headers })

    expect(status).toBe(200)
    expect(text).toContain(`\n${since}\n`)
  })

  it.each([
    ['', 'reflex-zone=Asia/Tokyo', 'Since 14:00.'],
    ['', 'another=1; reflex-zone=Asia/Tokyo; reflex-looked=1.2', 'Since 14:00.'],
    ['', 'reflex-zone=Mars', 'Since 05:00.'],
    ['', 'not-reflex-zone=Asia/Tokyo', 'Since 06:00.'],
    ['&zone=UTC', 'reflex-zone=Asia/Tokyo', 'Since 05:00.'],
  ])('%s with the cookie %s tells the time of the reader', async (zone, cookie, since) => {
    const asked = { headers: { ...headers, cookie } }
    const [, text] = await (await withHarbour()).ask(`/?since=2026-12-26T05:00Z${zone}`, asked)

    expect(text).toContain(`\n${since}\n`)
  })

  it.each([
    ['?since=lately', 'since has to be a moment, such as 2026-12-26T10:00Z'],
    ['?colour=red', 'it has an unknown field: colour'],
  ])('is refused for %s', async (query, refused) => {
    expect(await (await withHarbour()).ask(`/${query}`, { headers })).toEqual([400, refused])
  })

  it('is there also when a project is not, and says so', async () => {
    const { ask, enlist, logged } = open({
      broken: { news: () => Promise.reject(new Error('it is overloaded')) },
    })
    enlist('harbour')
    const [status, text] = await ask('/', { headers })

    expect(status).toBe(200)
    expect(text).toContain('mona/harbour did not answer, so nothing of it is counted here.')
    expect(logged).toMatchObject([
      { level: 'error', what: 'a project did not answer', project: 'mona/harbour' },
    ])
    expect(logged[0]?.why).toMatch(/^Error: it is overloaded\n/)
  })
})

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

describe('the door', () => {
  it.each([
    [new Error('disk full'), /^Error: disk full\n +at /],
    ['disk full', /^disk full$/],
  ])('says that something broke, and writes down what', async (thrown, why) => {
    const { post, logged, enlist } = open({ broken: { take: () => Promise.reject(thrown) } })
    enlist('harbour')

    expect(await post(visit)).toEqual([500, 'Something broke here. It is written down.'])
    expect(logged).toMatchObject([{ level: 'error', what: 'something broke' }])
    expect(logged[0]?.why).toMatch(why)
  })

  it('lets no page of another site use its answers', async () => {
    const { door } = open()
    const { headers } = await door(new Request('https://reflex.example/.env'))

    expect(Object.fromEntries(headers)).toEqual({
      'cache-control': 'no-store',
      'content-type': 'text/plain; charset=utf-8',
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
    })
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
