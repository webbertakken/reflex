import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const map = JSON.stringify({ version: 3, sources: ['src/board.ts'], mappings: 'AAAA;AACA' })
const { authorization } = mona

/** A Reflex that knows mona/harbour, and is handed this source map. */
const handOver = async (path: string, body = map, init: RequestInit = {}) => {
  const reflex = open()
  await reflex.put(vocabulary)
  const answer = await reflex.ask(path, {
    method: 'PUT',
    body,
    headers: { authorization },
    ...init,
  })
  return { ...reflex, answer }
}

// docs/specs/007-problems/spots.md, "What the makers hand over"
describe('a source map', () => {
  it('tells from then on where an error of that version arose', async () => {
    const { answer, ask, post, logged } = await handOver('/mona/harbour/maps/1.0.4/assets/main.js')
    const [step] = vocabulary.steps
    const told = { place: 'browser', version: '1.0.4', by: 'person' }
    await post({ ...told, errors: [{ step, at: ['assets/main.js:2:80'] }] })

    expect(answer).toEqual([204, ''])
    expect(logged).toContainEqual({
      level: 'info',
      what: 'a source map was handed over',
      project: 'mona/harbour',
    })
    const [, page] = await ask('/mona/harbour/1', { headers: { authorization } })
    expect(page).toContain('## Where in the code\n\n- src/board.ts:2 in 1.0.4: 1\n')
  })

  it('is asked for only when no version before had the same', async () => {
    const digest = createHash('sha256').update(map).digest('hex')
    const files = JSON.stringify({ 'assets/main.js': digest, 'assets/new.js': 'a'.repeat(64) })
    const { ask, logged } = await handOver('/mona/harbour/maps/1.0.4/assets/main.js')
    const put = { method: 'PUT', body: files, headers: { authorization } }

    expect(await ask('/mona/harbour/maps/1.0.5', put)).toEqual([200, '["assets/new.js"]'])
    expect(logged.at(-1)).toMatchObject({
      what: 'the source maps of a version were announced',
      project: 'mona/harbour',
    })
  })

  it.each([
    ['7', 400, 'it has to be an object'],
    ['{"a word.js":"a"}', 400, 'it has to be a script with the SHA-256 of its source map'],
    ['{"main.js":"a"}', 400, 'it has to be a script with the SHA-256 of its source map'],
    ['{}'.padEnd(1024 * 1024 + 1), 413, 'This takes at most 1024 KB.'],
  ])('is not asked for by what is no list of scripts', async (body, status, why) => {
    const { answer } = await handOver('/mona/harbour/maps/1.0.4', body)

    expect(answer).toEqual([status, why])
  })

  it('is asked for in a project that is here, up to what may come in a month', async () => {
    expect((await handOver('/mona/tram/maps/1.0.4', '{}')).answer).toEqual([
      404,
      'There is no such project here.',
    ])
    const { ask, accounts } = await handOver('/mona/harbour/maps/1.0.4', '{}')
    accounts.allow('mona', { messages: 1 })
    const put = { method: 'PUT', body: '{}', headers: { authorization } }
    expect((await ask('/mona/harbour/maps/1.0.5', put))[0]).toBe(429)
  })

  it('is missed in the log when an error of another version arose', async () => {
    const { post, logged } = await handOver('/mona/harbour/maps/1.0.4/assets/main.js')
    const [step] = vocabulary.steps
    const told = { place: 'browser', version: '1.0.5', by: 'person' }

    expect(await post({ ...told, errors: [{ step, at: ['assets/main.js:2:80'] }] })).toEqual([
      204,
      '',
    ])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'no source map or no key tells where an error arose',
      project: 'mona/harbour',
      why: '1.0.5',
    })
  })

  it('is taken from the makers alone', async () => {
    const { answer } = await handOver('/mona/harbour/maps/1.0.4/main.js', map, { headers: {} })
    expect(answer).toEqual([401, 'This takes the key of its makers.'])
  })

  it.each([
    '/mona/harbour/maps/latest/main.js',
    '/mona/harbour/maps/1.0.4/main.css',
    '/mona/harbour/maps/1.0.4/a%20word.js',
  ])('is of a script in a version, and not of %s', async (path) => {
    expect((await handOver(path)).answer).toEqual([
      400,
      'the address has to be maps, a version and a script, such as maps/1.0.4/main.js',
    ])
  })

  it('is handed over at its own address alone', async () => {
    expect((await handOver('/mona/harbour/xmaps/1.0.4/main.js')).answer).toEqual([
      404,
      'There is nothing here.',
    ])
  })

  it('is refused when it is none, or too long', async () => {
    const path = '/mona/harbour/maps/1.0.4/main.js'

    expect((await handOver(path, '{}')).answer).toEqual([
      400,
      'version has to be that of a source map',
    ])
    expect((await handOver(path, map.padEnd(8 * 1024 * 1024))).answer[0]).toBe(204)
    expect((await handOver(path, map.padEnd(8 * 1024 * 1024 + 1))).answer).toEqual([
      413,
      'This takes at most 8192 KB.',
    ])
  })

  it('is of a project that is here', async () => {
    expect((await handOver('/mona/tram/maps/1.0.4/main.js')).answer).toEqual([
      404,
      'There is no such project here.',
    ])
  })

  it('is handed over and never read', async () => {
    const { ask } = await handOver('/mona/harbour/maps/1.0.4/main.js')
    expect(await ask('/mona/harbour/maps/1.0.4/main.js', { headers: { authorization } })).toEqual([
      405,
      'This takes the source map of a file.',
    ])
    expect((await ask('/mona/harbour/maps', { headers: { authorization } }))[0]).toBe(404)
  })
})

// docs/specs/014-accounts/accounts.md, "What it may cost"
describe('source maps that take too much', () => {
  const headers = { authorization }
  const put = { method: 'PUT', body: map, headers }

  it('are refused once their blocks are as many as may come in a month', async () => {
    const { ask, accounts, answer, logged } = await handOver('/mona/harbour/maps/1.0.4/a.js')
    accounts.allow('mona', { messages: 1 })

    expect(answer[0]).toBe(204)
    expect(await ask('/mona/harbour/maps/1.0.4/b.js', put)).toEqual([
      429,
      'This project told all that it may this month.',
    ])
    expect(logged.at(-1)).toMatchObject({ level: 'warn', project: 'mona/harbour' })
  })

  it('are refused once the project is as large as it may be', async () => {
    const refused = 'this project keeps 1 GB already'
    const reflex = open({ broken: { keepMap: async () => ({ refused }) } })
    await reflex.put(vocabulary)

    expect(await reflex.ask('/mona/harbour/maps/1.0.4/a.js', put)).toEqual([
      409,
      `Nothing changed: ${refused}.`,
    ])
    expect(reflex.logged.at(-1)).toMatchObject({ level: 'warn', why: refused })
  })
})
