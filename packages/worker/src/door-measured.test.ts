import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

const drag = { group: 'Moving a stop', name: 'City map', is: 60, unit: 'ms', atMost: 50 }

const withRound = async () => {
  const reflex = open()
  await reflex.ask('/mona/tram', { method: 'PUT', body: JSON.stringify(vocabulary), headers: mona })
  const round = {
    commit: '499aaea',
    committed: '2026-12-20T21:14:03Z',
    at: '2026-12-20T23:09:00Z',
    measurements: [drag, { ...drag, name: 'Städte, 100%' }],
  }
  await reflex.ask('/mona/tram/rounds', {
    method: 'POST',
    body: JSON.stringify(round),
    headers: mona,
  })
  return reflex
}

// docs/specs/015-measurements/measurements.md, "On the pages"
describe('what is measured in a project', () => {
  it('is told at its own address, with one measurement behind that', async () => {
    const { ask } = await withRound()

    const [status, all] = await ask('/mona/tram/measured', { headers: mona })
    expect([status, all]).toEqual([200, expect.stringContaining('# None of two is over budget.\n')])
    expect(all).toContain('- moving-a-stop-städte-100: Städte, 100%. 60 of 50 ms, over once\n')

    const [, one] = await ask('/mona/tram/measured/moving-a-stop-city-map', { headers: mona })
    expect(one).toContain('# Moving a stop, City map: 60 ms, over its budget of 50 ms for once.\n')
    const [, other] = await ask('/mona/tram/measured/moving-a-stop-st%C3%A4dte-100', {
      headers: mona,
    })
    expect(other).toContain('# Moving a stop, Städte, 100%: 60 ms')
  })

  it('is a text for whoever comes with a browser too, as long as it has no page', async () => {
    const { ask } = await withRound()
    const headers = { ...mona, accept: 'text/html' }

    expect((await ask('/mona/tram/measured', { headers }))[1]).toContain('# None of two')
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
