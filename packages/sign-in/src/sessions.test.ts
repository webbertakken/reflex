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

    await sessions.endBrowserOf(one)
    await sessions.endBrowserOf('0'.repeat(64))
    expect([await isIn(one), await isIn(two)]).toEqual([false, true])
    await sessions.endAllOf(mona.number)
    expect([await isIn(two), await isIn(three), await isIn(other)]).toEqual([false, false, true])
  })
})

const withPass = async (at = now) => {
  const sessions = Sessions.on(memory())
  const { token } = await sessions.begin(mona, now)
  const pass = String(await sessions.passFor(token, at))
  return { sessions, token, pass }
}

describe('a pass for a frame', () => {
  it('lets one frame in, until the session ends that gave it', async () => {
    const { sessions, pass } = await withPass(now + 29 * DAY)
    const taken = await sessions.takePass(pass, now + 29 * DAY)

    expect(taken).toMatchObject({ account: mona, seconds: DAY / 1000 })
    expect(await sessions.whoHas(String(taken?.token), now + 30 * DAY - 1)).toEqual(mona)
    expect(await sessions.whoHas(String(taken?.token), now + 30 * DAY)).toBeNull()
  })

  it('works once, also for two at the same moment', async () => {
    const { sessions, pass } = await withPass()
    const taken = await Promise.all([sessions.takePass(pass, now), sessions.takePass(pass, now)])

    expect(taken.filter((one) => one !== null)).toHaveLength(1)
    expect(await sessions.takePass(pass, now)).toBeNull()
  })

  it('is good for a minute, and is no session, nor a session a pass', async () => {
    const { sessions, token, pass } = await withPass()

    expect(await sessions.whoHas(pass, now)).toBeNull()
    expect(await sessions.takePass(token, now)).toBeNull()
    expect(await sessions.takePass(pass, now + 60_000)).toBeNull()
    expect(await sessions.takePass(pass, now + 59_999)).not.toBeNull()
  })

  it('is given by nobody who is not signed in', async () => {
    const { sessions, token } = await withPass()

    expect(await sessions.passFor('0'.repeat(64), now)).toBeNull()
    expect(await sessions.passFor(token, now + 30 * DAY)).toBeNull()
  })

  it.each(['the page', 'the frame'])('signs out with its browser, from %s', async (where) => {
    const { sessions, token, pass } = await withPass()
    const frame = String((await sessions.takePass(pass, now))?.token)
    const unused = String(await sessions.passFor(token, now))

    await sessions.endBrowserOf(where === 'the page' ? token : frame)
    expect(await sessions.whoHas(token, now)).toBeNull()
    expect(await sessions.whoHas(frame, now)).toBeNull()
    expect(await sessions.takePass(unused, now)).toBeNull()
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
    expect(SessionCookie.gone[0]).toContain('__Host-reflex-session=; Max-Age=0;')
  })

  it('of a frame is one that a browser keeps for the software around that alone', () => {
    const token = 'b2'.repeat(32)
    const bounds = 'Path=/; HttpOnly; Secure; SameSite=None; Partitioned'

    expect(SessionCookie.keptInFrame(token, 60)).toBe(
      `__Host-reflex-framed=${token}; Max-Age=60; ${bounds}`,
    )
    expect(SessionCookie.gone[1]).toBe(`__Host-reflex-framed=; Max-Age=0; ${bounds}`)
    expect(SessionCookie.read(`__Host-reflex-framed=${token}`)).toBe(token)
  })

  it.each([null, '', '__Host-reflex-session=', '__Host-reflex-session=a', 'reflex-session=a'])(
    'is none in %s',
    (cookies) => {
      expect(SessionCookie.read(cookies)).toBeNull()
    },
  )
})
