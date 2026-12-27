import { describe, expect, it } from 'vitest'
import { open, vocabulary } from './try-door.ts'

const map = JSON.stringify({ version: 3, sources: ['src/board.ts'], mappings: 'AAAA;AACA' })
const authorization = 'Bearer a key'

/** A Reflex that knows harbour, and is handed this source map. */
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
    const { answer, ask, post, logged } = await handOver('/harbour/maps/1.0.4/assets/main.js')
    const [step] = vocabulary.steps
    const told = { place: 'browser', version: '1.0.4', by: 'person' }
    await post({ ...told, errors: [{ step, at: ['assets/main.js:2:80'] }] })

    expect(answer).toEqual([204, ''])
    expect(logged).toContainEqual({
      level: 'info',
      what: 'a source map was handed over',
      product: 'harbour',
    })
    const [, page] = await ask('/harbour/1', { headers: { authorization } })
    expect(page).toContain('## Where in the code\n\n- src/board.ts:2 in 1.0.4: 1\n')
  })

  it('is taken from the makers alone', async () => {
    const { answer } = await handOver('/harbour/maps/1.0.4/main.js', map, { headers: {} })
    expect(answer).toEqual([401, 'This takes the key of its makers.'])
  })

  it.each([
    '/harbour/maps/latest/main.js',
    '/harbour/maps/1.0.4/main.css',
    '/harbour/maps/1.0.4/a%20word.js',
  ])('is of a script in a version, and not of %s', async (path) => {
    expect((await handOver(path)).answer).toEqual([
      400,
      'the address has to be maps, a version and a script, such as maps/1.0.4/main.js',
    ])
  })

  it('is handed over at its own address alone', async () => {
    expect((await handOver('/harbour/xmaps/1.0.4/main.js')).answer).toEqual([
      404,
      'There is nothing here.',
    ])
  })

  it('is refused when it is none, or too long', async () => {
    const path = '/harbour/maps/1.0.4/main.js'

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

  it('is of a product that is here', async () => {
    expect((await handOver('/tram/maps/1.0.4/main.js')).answer).toEqual([
      404,
      'There is no such product here.',
    ])
  })

  it('is handed over and never read', async () => {
    const { ask } = await handOver('/harbour/maps/1.0.4/main.js')
    expect(await ask('/harbour/maps/1.0.4/main.js', { headers: { authorization } })).toEqual([
      405,
      'This takes the source map of a file.',
    ])
    expect((await ask('/harbour/maps', { headers: { authorization } }))[0]).toBe(404)
  })
})
