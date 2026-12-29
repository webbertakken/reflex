import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const opened = {
  events: [['page', 'open']],
  name: 'Pages opened',
  means: 'Somebody opened a page.',
}

const withEvents = async () => {
  const reflex = open()
  await reflex.put({ ...vocabulary, events: { page: { open: [], close: [] } } })
  await reflex.ask('/mona/harbour/names', {
    method: 'PUT',
    body: JSON.stringify({ names: [opened] }),
    headers: mona,
  })
  const answer = await reflex.post({
    place: 'server',
    version: '4.8.1',
    by: 'person',
    events: [{ event: ['page', 'open'], times: 30 }],
  })
  expect(answer).toEqual([204, ''])
  return reflex
}

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('what happens in a project', () => {
  it('is told at its own address, in the days that are asked for', async () => {
    const { ask } = await withEvents()
    const accept = 'text/html'

    const [status, text] = await ask('/mona/harbour/happened', { headers: { ...mona, accept } })
    expect(status).toBe(200)
    expect(text).toContain('# It is too early to say what changed.\n')
    expect(text).toContain('That takes more than 14 days')
    expect(text).toContain('- Page: 30.\n')

    const [, today] = await ask('/mona/harbour/happened?days=1', { headers: mona })
    expect(today).toContain('That takes more than 2 days')
    expect(await ask('/mona/harbour/happened?days=2', { headers: mona })).toEqual([
      400,
      'days has to be 1, 7 or 30',
    ])
  })

  it('is for its makers alone, and only read', async () => {
    const { ask } = await withEvents()

    expect((await ask('/mona/harbour/happened'))[0]).toBe(401)
    expect((await ask('/mona/tram/happened', { headers: mona }))[0]).toBe(404)
    expect((await ask('/mona/harbour/happened', { method: 'POST', headers: mona }))[0]).toBe(404)
  })
})
