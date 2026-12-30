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

// docs/specs/008-tasks/tasks.md, "Something bad"
describe('something bad at its fact', () => {
  const at = '/mona/harbour/2026-12-26/happened/page/open'
  const deciding = async () => {
    const { ask } = await withEvents()
    await ask('/mona/harbour/names', {
      method: 'PUT',
      body: JSON.stringify({ names: [{ ...opened, more: 'bad' }] }),
      headers: mona,
    })
    const decide = (does: string, where = at) =>
      ask(where, { method: 'POST', body: new URLSearchParams({ does }), headers: mona })
    return { decide, text: async () => (await ask(at, { headers: mona }))[1] }
  }

  it('is left until somebody takes that back', async () => {
    const { decide, text } = await deciding()

    expect(await decide('leave')).toEqual([
      200,
      'It is left as it is. Reflex asks you again once it comes twice as often.',
    ])
    expect(await text()).toContain('at 30 a day. Reflex asks you again from 60 a day on.')
    expect(await decide('undo')).toEqual([200, 'It is as it was before.'])
    expect(await text()).toContain('- choices: why | leave it')
    expect(await decide('undo')).toEqual([409, 'Nothing changed: nobody asked why.'])
  })

  it('is the only thing that can be left', async () => {
    const { decide } = await deciding()

    expect(await decide('leave', '/mona/harbour/2026-12-26/used')).toEqual([
      409,
      'Nothing changed: only what happens can be left as it is.',
    ])
  })
})

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('what happens in a project', () => {
  it('is told at its own address, in the days that are asked for', async () => {
    const { ask } = await withEvents()

    const [status, text] = await ask('/mona/harbour/happened', { headers: mona })
    expect(status).toBe(200)
    expect(text).toContain('# Pages opened, 30 times in the first hour.\n')
    expect(text).toContain('Whether that is more than usual is known from 27 December, 17:00 on.')
    expect(text).toContain('- page: 30.\n')

    const [, week] = await ask('/mona/harbour/happened?days=7', { headers: mona })
    expect(week).toContain('Whether that is more than usual is known from 9 January on.')
    const [, year] = await ask('/mona/harbour/happened?days=365', { headers: mona })
    expect(year).toContain('What changed is told of fewer days.')
    expect(await ask('/mona/harbour/happened?days=2', { headers: mona })).toEqual([
      400,
      'days has to be 1, 7, 30 or 365',
    ])
  })

  it('is a page for whoever comes with a browser', async () => {
    const { ask } = await withEvents()
    const headers = { ...mona, accept: 'text/html' }

    const [, page] = await ask('/mona/harbour/happened', { headers })
    expect(page).toContain('<h1>Pages opened, 30 times in the first hour.</h1>')
    const [, event] = await ask('/mona/harbour/happened/page/open', { headers })
    expect(event).toMatch(/<h1 class="answer">\s*<span>Pages opened[^]*<b>30<\/b>/)
    const [, group] = await ask('/mona/harbour/happened/page', { headers })
    expect(group).toMatch(/<h1 class="answer">\s*<span>Page<[^]*<b>30<\/b>/)
  })

  it('is a field as well, which an agent reads as it reads the news', async () => {
    const { ask } = await withEvents()
    const at = (address: string, accept = '*/*') => ask(address, { headers: { ...mona, accept } })

    expect(await at('/mona/harbour/field?days=1')).toEqual(
      await at('/mona/harbour/happened?days=1'),
    )
    expect((await at('/mona/harbour/field', 'text/html'))[1]).toContain('>Everything</a')
    expect((await at('/mona/tram/field'))[0]).toBe(404)
    expect((await ask('/mona/harbour/field', { method: 'POST', headers: mona }))[0]).toBe(404)
  })

  it('is told of all projects at one address, in both looks and in the same days', async () => {
    const { ask } = await withEvents()
    const at = (address: string, accept = '*/*') => ask(address, { headers: { ...mona, accept } })

    const [status, text] = await at('/_/happened?days=1')
    expect([status, text]).toEqual([
      200,
      expect.stringContaining('# Nothing stands out anywhere.\n'),
    ])
    expect(text).toContain('## mona/harbour\n\n- Pages opened, 30 times in the first hour.\n')
    expect(await at('/_/field?days=1')).toEqual([status, text])
    expect((await at('/_/field', 'text/html'))[1]).toContain('class="hours-of"')
    expect((await ask('/_/happened'))[0]).toBe(401)
    expect((await ask('/_/happened', { method: 'POST', headers: mona }))[0]).toBe(404)
  })

  it('has how long something takes at an address of its own, once its makers say so', async () => {
    const { ask } = await withEvents()
    const timings = [
      {
        name: 'Opening a page',
        means: 'Until it shows.',
        unit: 'ms',
        ranges: [{ events: [['page', 'open']], upTo: 400 }],
      },
    ]
    const body = JSON.stringify({ names: [], timings })
    await ask('/mona/harbour/names', { method: 'PUT', body, headers: mona })
    const at = '/mona/harbour/happened/Opening%20a%20page'

    expect((await ask(at, { headers: mona }))[1]).toContain('Three of four took at most 400 ms.')
    const [, page] = await ask(at, { headers: { ...mona, accept: 'text/html' } })
    expect(page).toContain('In which range')
  })

  it('has one event and one group of them at addresses of their own', async () => {
    const { ask } = await withEvents()
    const at = (address: string) => ask(`/mona/harbour/happened/${address}`, { headers: mona })

    expect((await at('page/open?days=30'))[1]).toContain('# Pages opened, 30 times today.\n')
    expect((await at('p%61ge/open'))[0]).toBe(200)
    expect((await at('page'))[1]).toContain('## What is in it\n')
    expect((await at('page/close'))[0]).toBe(404)
    expect((await at('Page'))[0]).toBe(404)
    expect((await at('%E0%A4%A'))[0]).toBe(404)
  })

  it('is for its makers alone, and only read', async () => {
    const { ask } = await withEvents()

    expect((await ask('/mona/harbour/happened'))[0]).toBe(401)
    expect((await ask('/mona/tram/happened', { headers: mona }))[0]).toBe(404)
    expect((await ask('/mona/harbour/happened', { method: 'POST', headers: mona }))[0]).toBe(404)
  })
})
