import { memory } from '@reflex/ledger/memory'
import { describe, expect, it } from 'vitest'
import { SessionCookie } from './session-cookie.ts'
import { Sessions } from './sessions.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const DAY = 86_400_000
const mona = { number: 583231, name: 'mona' }
const hubot = { number: 480938, name: 'hubot' }

describe('a session', () => {
  it('is of whoever signed in, for 30 days', async () => {
    const sessions = Sessions.on(memory())
    const { token, seconds } = await sessions.begin(mona, now)

    expect(seconds * 1000).toBe(30 * DAY)
    expect(await sessions.whoHas(token, now + 30 * DAY - 1)).toEqual(mona)
    expect(await sessions.whoHas(token, now + 30 * DAY)).toBeNull()
    expect(await sessions.whoHas('0'.repeat(64), now)).toBeNull()
  })

  it('is kept as a digest alone, and not after its end', async () => {
    const sql = memory()
    const sessions = Sessions.on(sql)
    const { token } = await sessions.begin(mona, now)
    const kept = () => sql.run('SELECT * FROM sessions')

    expect(kept()).toHaveLength(1)
    expect(JSON.stringify(kept())).not.toContain(token)
    await sessions.begin(hubot, now + 30 * DAY)
    expect(kept()).toMatchObject([{ name: 'hubot' }])
  })

  it('ends in one browser, or in all of its account', async () => {
    const sessions = Sessions.on(memory())
    const begin = async (who: typeof mona) => (await sessions.begin(who, now)).token
    const [one, two, three] = [await begin(mona), await begin(mona), await begin(mona)]
    const other = await begin(hubot)
    const isIn = async (token: string) => (await sessions.whoHas(token, now)) !== null

    await sessions.end(one)
    expect([await isIn(one), await isIn(two)]).toEqual([false, true])
    await sessions.endAllOf(mona.number)
    expect([await isIn(two), await isIn(three), await isIn(other)]).toEqual([false, false, true])
  })
})

describe('the cookie of a session', () => {
  it('holds what no script can read, and no other site can send', () => {
    const token = 'a1'.repeat(32)
    const cookie = SessionCookie.kept(token, 60)

    expect(cookie).toBe(
      `__Host-reflex-session=${token}; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Lax`,
    )
    expect(SessionCookie.read(`a=b; __Host-reflex-session=${token}`)).toBe(token)
    expect(SessionCookie.gone).toContain('__Host-reflex-session=; Max-Age=0;')
  })

  it.each([null, '', '__Host-reflex-session=', '__Host-reflex-session=a', 'reflex-session=a'])(
    'is none in %s',
    (cookies) => {
      expect(SessionCookie.read(cookies)).toBeNull()
    },
  )
})
