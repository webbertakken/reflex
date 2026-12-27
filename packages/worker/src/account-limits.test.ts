import { describe, expect, it } from 'vitest'
import { mona, open, visit, vocabulary } from './try-door.ts'

// docs/specs/014-accounts/accounts.md, "What it may cost"
describe('whoever has a key', () => {
  it('asks 600 times a minute at most, and sends as many messages as there are', async () => {
    const { ask, post, put, clock } = open()
    await put(vocabulary)
    for (let nth = 1; nth < 600; nth += 1) await ask('/nothing', { headers: mona })

    expect(await ask('/mona', { headers: mona })).toEqual([
      429,
      'This takes 600 requests a minute with a key.',
    ])
    // Where that goes is not remembered yet, so the list of the accounts would be asked.
    expect(await post(visit, mona)).toHaveProperty('0', 429)
    expect(await post(visit, { authorization: "Bearer mona's site" })).toHaveProperty('0', 204)
    expect(await post(visit, mona)).toHaveProperty('0', 204)
    clock.now += 60_000
    expect(await ask('/mona', { headers: mona })).toHaveProperty('0', 200)
  })

  it('takes along all that is kept of a project three times a minute', async () => {
    const { ask, put } = open()
    await put(vocabulary)
    const take = () => ask('/mona/harbour/kept.json', { headers: mona })
    for (let nth = 0; nth < 3; nth += 1) expect((await take())[0]).toBe(200)

    expect(await take()).toEqual([429, 'All that is kept is given 3 times a minute.'])
  })

  it('has to have all of it, and not a part that is alike', async () => {
    const { ask } = open()
    for (let nth = 0; nth < 50; nth += 1) {
      const init = { method: 'PUT', headers: { authorization: `Bearer key ${nth}` } }
      expect((await ask('/hubot', init))[0]).toBe(401)
    }
  })
})
