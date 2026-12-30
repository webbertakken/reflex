import { describe, expect, it } from 'vitest'
import { open, visit, vocabulary } from './try-door.ts'

const runner = { authorization: 'Bearer a key' }
const makers = { authorization: "Bearer mona's key" }

/** The account mona, whose harbour told of one error, and which is called port from now on. */
const renamed = async (setting = {}) => {
  const reflex = open(setting)
  const { ask, put } = reflex
  const say = (path: string, method: string, body: unknown, headers: HeadersInit = makers) =>
    ask(path, { method, headers, body: JSON.stringify(body) })
  await put({ ...vocabulary, steps: ['pull'] })
  await say('/mona/harbour', 'POST', { ...visit, errors: [{ step: 'pull' }] })
  const outcome = await say('/mona', 'PUT', { name: 'port' }, runner)
  const read = async (path: string) => ask(path, { headers: makers })
  return { ...reflex, say, read, outcome }
}

// docs/specs/014-accounts/accounts.md, "What an account is"
describe('an account that got another name', () => {
  it('is written down, and answers nothing', async () => {
    const { outcome, logged } = await renamed()

    expect(outcome).toEqual([204, ''])
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'an account got another name',
      account: 'mona',
    })
  })

  it('has one page for both addresses, which says the new name', async () => {
    const { read } = await renamed()

    for (const within of ['', '/harbour', '/harbour/1', '/harbour/1/errors', '/harbour/queue']) {
      const [status, words] = await read(`/port${within}`)
      expect(await read(`/mona${within}`)).toEqual([status, words])
      expect(status).toBeLessThan(300)
      expect(words).not.toContain('mona/harbour')
    }
    expect((await read('/mona'))[1]).toContain(
      'port was called mona. Links and messages to that name still arrive here.',
    )
  })

  it('goes on taking messages, a vocabulary and decisions at the former address', async () => {
    const { say, read, ask } = await renamed()

    expect((await say('/mona/harbour', 'POST', visit))[0]).toBe(204)
    expect((await say('/mona/harbour', 'PUT', vocabulary))[0]).toBe(204)
    const decision = { method: 'POST', headers: makers, body: 'does=repair' }
    expect((await ask('/mona/harbour/1', decision))[0]).toBe(200)
    expect((await read('/queue'))[1]).toContain('- port/harbour/1, waiting:')
  })

  it('takes its own key at the former address for no stranger', async () => {
    const { say } = await renamed()

    // Without a key only so many come in within a minute.
    for (let nth = 0; nth < 99; nth++) {
      expect((await say('/mona/harbour', 'POST', visit))[0]).toBe(204)
    }
  })

  it('tells nobody else that it had another name', async () => {
    const { ask, openAccount } = await renamed()
    openAccount('hubot')
    const headers = { authorization: "Bearer hubot's key" }

    const nothing = [404, 'There is nothing here.']
    for (const path of ['/mona', '/port', '/mona/harbour']) {
      expect(await ask(path, { headers })).toEqual(nothing)
    }
  })

  it('gets that name by itself', async () => {
    const { say } = await renamed()

    expect(await say('/port', 'PUT', { name: 'quay', most: { projects: 1 } }, runner)).toEqual([
      409,
      'Nothing changed: another name is given by itself.',
    ])
    expect((await say('/port', 'PUT', { name: 'quay' }))[0]).toBe(401)
  })
})
