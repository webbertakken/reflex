import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const drag = { group: 'Moving a stop', name: 'City map', is: 60, unit: 'ms', atMost: 50 }

const withRound = async (values: readonly number[] = [60]) => {
  const reflex = open()
  await reflex.ask('/mona/tram', { method: 'PUT', body: JSON.stringify(vocabulary), headers: mona })
  const rounds = values.map((is, nth) => ({
    commit: `499aaea${nth}`,
    committed: `2026-12-20T1${nth}:14:03Z`,
    at: `2026-12-20T1${nth}:30:00Z`,
    measurements: [
      { ...drag, is },
      { ...drag, name: 'Städte, 100%' },
    ],
  }))
  await reflex.ask('/mona/tram/rounds', {
    method: 'POST',
    body: JSON.stringify(rounds),
    headers: mona,
  })
  return reflex
}

// docs/specs/015-measurements/measurements.md, "On the pages"
describe('what is measured in a project', () => {
  it('is told at its own address, with one measurement behind that', async () => {
    const { ask } = await withRound()

    const [status, all] = await ask('/mona/tram/measured', { headers: mona })
    expect([status, all]).toEqual([
      200,
      expect.stringContaining('# Moving a stop is slow the last time.\n'),
    ])
    expect(all).toContain(
      '- moving-a-stop-städte-100: Städte, 100%. 60 of 50 ms, slow the last time\n',
    )

    const [, one] = await ask('/mona/tram/measured/moving-a-stop-city-map', { headers: mona })
    expect(one).toContain('# Moving a stop is slow the last time.\n\nCity map. ')
    const [, other] = await ask('/mona/tram/measured/moving-a-stop-st%C3%A4dte-100', {
      headers: mona,
    })
    expect(other).toContain('# Moving a stop is slow the last time.\n\nStädte, 100%. ')
  })

  it.each([
    [
      '/mona/tram/measured',
      '<h1>Moving a stop is <span class="bad">slow the last time</span>.</h1>',
    ],
    [
      '/mona/tram/measured/moving-a-stop-city-map',
      '<h1>Moving a stop is <span class="bad">slow the last time',
    ],
  ])('is a page for whoever comes with a browser: %s', async (address, says) => {
    const { ask } = await withRound()

    expect(await ask(address, { headers: { ...mona, accept: 'text/html' } })).toEqual([
      200,
      expect.stringContaining(says),
    ])
  })

  it('is decided about at its own address, and done by an agent on the queue', async () => {
    const { ask } = await withRound([60, 40, 60, 40, 60, 40, 40, 40])
    const at = 'mona/tram/measured/moving-a-stop-city-map'
    const decides = (body: string) => ask(`/${at}`, { method: 'POST', body, headers: mona })
    const acts = (act: object) =>
      ask(`/mona/tram/queue/measured/moving-a-stop-city-map`, {
        method: 'POST',
        body: JSON.stringify({ agent: 'mender-1', ...act }),
        headers: mona,
      })

    expect(await decides('does=later')).toEqual([
      200,
      'Reflex asks again once it was over its budget more often.',
    ])
    expect(await decides('does=undo')).toEqual([200, 'It is as it was before.'])
    expect(await decides('does=resolve')).toEqual([
      400,
      expect.stringContaining('budget, repair, why, later, undo or choose'),
    ])
    expect(await decides('does=why')).toEqual([
      409,
      'Nothing changed: it did not move in the last 14 days.',
    ])
    expect(await decides('does=budget')).toEqual([
      200,
      'It is on the queue, for the next agent that is free.',
    ])

    const [, has] = await acts({ does: 'take' })
    expect(has).toContain(`End it with: reflex done ${at} <commit>`)
    await acts({ does: 'ask', words: 'For both?', choices: ['Both', 'This one'], pick: 0 })
    expect(await decides('does=choose&choice=1')).toEqual([
      200,
      'The agent reads your choice at its next sign.',
    ])
    expect(await acts({ does: 'done', version: '499aaea' })).toEqual([
      200,
      `${at} is said to be repaired in 499aaea. Rounds of that commit and later ones tell whether that holds.`,
    ])
  })

  it('takes nothing where all of it is told', async () => {
    const { ask } = await withRound()

    const post = { method: 'POST', body: 'does=later', headers: mona }
    expect((await ask('/mona/tram/measured', post))[0]).toBe(404)
  })

  it.each([
    ['/mona/tram/measured/none', mona, 404],
    ['/mona/tram/measured/%E0%A4%A', mona, 404],
    ['/mona/tram/measured/a/b', mona, 404],
    ['/mona/ferry/measured', mona, 404],
    ['/mona/tram/measured', {}, 401],
  ])('is not there: %s', async (address, headers, status) => {
    const { ask } = await withRound()

    expect((await ask(address, { headers }))[0]).toBe(status)
  })
})
