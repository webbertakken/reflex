import { GitHub, type Person } from '@reflex/sign-in'
import { describe, expect, it } from 'vitest'
import { mona as key, now, open, visit, vocabulary } from './try-door.ts'

const host = 'https://reflex.example'
const accept = 'text/html,*/*;q=0.8'
const mona: Person = { number: 583231, name: 'mona' }

/** A hosted Reflex on which an account expects mona, and a browser with its cookies. */
const withMona = async ({
  isExpected = true,
  mayOpen = false,
  says = mona,
  hasNoPass = false,
}: {
  readonly isExpected?: boolean
  readonly mayOpen?: boolean
  readonly says?: Person | null
  readonly hasNoPass?: boolean
} = {}) => {
  const told = { says }
  const asked: string[] = []
  const github = GitHub.as({
    id: 'an app',
    secret: 'a secret',
    ask: async (address) =>
      address.endsWith('/user')
        ? Response.json({ id: told.says?.number, login: told.says?.name })
        : Response.json(
            told.says === null
              ? { error: 'incorrect_client_credentials' }
              : { access_token: 'a token' },
          ),
  })
  const opened = open({
    signIn: {
      mayOpen: (number) => mayOpen && number === mona.number,
      github,
    },
    around: (inside) => ({
      ...inside,
      ...(hasNoPass && { passFor: async () => null }),
      comesIn: (token, at) => {
        asked.push(token)
        return inside.comesIn(token, at)
      },
    }),
  })
  if (isExpected) opened.accounts.letIn('mona', 'Mona', now)
  await opened.put(vocabulary)
  await opened.post({ ...visit, errors: [{ step: 'pull' }] })
  opened.logged.length = 0

  const jar = new Map<string, string>()
  const browse = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers({ accept, ...Object.fromEntries(new Headers(init.headers)) })
    headers.set('cookie', [...jar].map((pair) => pair.join('=')).join('; '))
    const answer = await opened.door(new Request(new URL(path, host), { ...init, headers }))
    for (const cookie of answer.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(cookie) ?? []
      if (value === '') jar.delete(name)
      else jar.set(name, value)
    }
    return {
      status: answer.status,
      to: answer.headers.get('location'),
      headers: answer.headers,
      page: await answer.text(),
    }
  }
  /** Goes to GitHub, and gives the address by which that sends somebody back. */
  const goToGitHub = async (
    path = '/_/sign-in?to=%2Fmona%2Fharbour%2F1',
    answer = 'code=a+code',
  ) => {
    const { to } = await browse(path)
    const state = new URL(String(to)).searchParams.get('state')
    return `/_/signed-in?${answer}&state=${state}`
  }
  const signIn = async () => browse(await goToGitHub())
  const decide = (headers: HeadersInit) =>
    browse('/mona/harbour/1', {
      method: 'POST',
      body: new URLSearchParams({ does: 'repair' }),
      headers,
    })

  return { ...opened, asked, jar, browse, goToGitHub, signIn, decide }
}

const buttonIn = (page: string): string | undefined =>
  /<a class="choice first" href="([^"]*)"/.exec(page)?.[1]?.replaceAll('&amp;', '&')

describe('a page for whoever is not signed in', () => {
  it('has the way in, and tells nothing else', async () => {
    const { browse } = await withMona()
    const { status, page, headers } = await browse('/mona/harbour/1?zone=UTC')

    expect(status).toBe(401)
    expect(page).toContain('<h1>Sign in to read this.</h1>')
    expect(page).toContain('Sign in with GitHub')
    expect(buttonIn(page)).toBe('/_/sign-in?to=%2Fmona%2Fharbour%2F1%3Fzone%3DUTC')
    expect(page).not.toMatch(/pull|<script/)
    expect(headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(headers.get('cache-control')).toBe('no-store')
  })

  it('is no page for a program, nor where nobody can sign in', async () => {
    const refused = [401, 'This takes the key of its makers.']
    const { ask, logged } = await withMona()

    expect(await ask('/')).toEqual(refused)
    expect(logged).toEqual([{ level: 'warn', what: 'the key was wrong, or there was none' }])
    expect(await open().ask('/', { headers: { accept } })).toEqual(refused)
  })
})

describe('somebody whom an account expects', () => {
  it('is back at the page that they opened, and reads it', async () => {
    const { signIn, browse, jar, logged } = await withMona()
    const { status, to } = await signIn()

    expect([status, to]).toEqual([303, '/mona/harbour/1'])
    expect([...jar.keys()]).toEqual(['__Host-reflex-session'])
    expect(logged).toEqual([{ level: 'info', what: 'somebody signed in', who: 583231 }])
    const page = await browse('/mona/harbour/1')
    expect(page.status).toBe(200)
    expect(page.page).toMatch(/Signed in as mona\. <a href="\/_\/sign-out">Sign out<\/a>/)
  })

  it('decides from a page of this Reflex alone', async () => {
    const { signIn, decide, logged, ask } = await withMona()
    await signIn()
    logged.length = 0

    expect((await decide({})).status).toBe(401)
    expect((await decide({ origin: 'null' })).status).toBe(403)
    expect((await decide({ origin: 'https://elsewhere.example' })).status).toBe(403)
    expect((await ask('/', { headers: key }))[1]).toContain('needs you')
    expect((await decide({ origin: host })).status).toBe(303)
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'a person decided: repair',
      project: 'mona/harbour',
      who: 583231,
    })
  })

  it('is out as soon as somebody takes them out', async () => {
    const { signIn, browse, accounts, decide } = await withMona()
    await signIn()
    accounts.letIn('mona', 'hubot', now)
    accounts.greet({ number: 480938, name: 'hubot' }, now)
    accounts.takeOut('mona', mona.number)

    expect((await browse('/')).status).toBe(401)
    const { status, page } = await decide({ origin: host })
    expect([status, page]).toEqual([401, 'You are signed out. Load this page again to sign in.'])
  })

  it('is no stranger, however much they read', async () => {
    const { signIn, browse } = await withMona()
    await signIn()
    const statuses = new Set<number>()
    for (let nth = 0; nth < 70; nth++) statuses.add((await browse('/mona/harbour')).status)

    expect(statuses).toEqual(new Set([200]))
  })
})

describe('somebody who is signed in already', () => {
  it('goes on without GitHub', async () => {
    const { signIn, browse } = await withMona()
    await signIn()

    expect(await browse('/_/sign-in?to=%2F_%2Flet-in')).toMatchObject({
      status: 303,
      to: '/_/let-in',
    })
  })

  it('leaves nothing behind of the account before this one', async () => {
    const { signIn, browse, goToGitHub, jar } = await withMona()
    await signIn()
    const before = String(jar.get('__Host-reflex-session'))
    await browse(await goToGitHub('/_/sign-in?other=yes'))

    expect((await browse('/mona/harbour')).status).toBe(200)
    jar.set('__Host-reflex-session', before)
    expect((await browse('/mona/harbour')).status).toBe(401)
  })

  it('is let in whatever strangers send from the same address', async () => {
    const { signIn, browse, post } = await withMona()
    await signIn()
    for (let nth = 0; nth < 70; nth++) await post(visit)

    expect((await post(visit))[0]).toBe(429)
    expect((await browse('/mona/harbour')).status).toBe(200)
  })

  it('gets no pass once the session is over', async () => {
    const { signIn, browse } = await withMona({ hasNoPass: true })
    await signIn()

    expect((await browse('/_/let-in')).status).toBe(401)
  })
})

describe('whoever makes up a session', () => {
  it('soon asks nothing of what keeps them', async () => {
    const { browse, jar, asked } = await withMona()
    jar.set('__Host-reflex-session', 'a1'.repeat(32))
    const statuses = []
    for (let nth = 0; nth < 100; nth++) statuses.push((await browse('/mona/harbour')).status)

    expect(statuses.filter((status) => status === 401)).toHaveLength(59)
    expect(statuses.at(-1)).toBe(429)
    expect(asked).toHaveLength(61)
  })
})

describe('whoever is not let in', () => {
  it('reads their own number, and can try another account', async () => {
    const { signIn, jar, logged, browse } = await withMona({ isExpected: false })
    const { status, page } = await signIn()

    expect(status).toBe(403)
    expect(page).toContain('Nobody has let mona in here yet.')
    expect(page).toContain('with your number at GitHub: 583231.')
    expect(buttonIn(page)).toBe('/_/sign-in?to=%2Fmona%2Fharbour%2F1&other=yes')
    expect((await browse(String(buttonIn(page)))).to).toMatch(/prompt=select_account$/)
    expect(jar.has('__Host-reflex-session')).toBe(false)
    expect(logged).toEqual([{ level: 'warn', what: 'somebody signed in whom nobody named' }])
  })

  it('is let in when they may open an account, though they are in none', async () => {
    const { signIn, browse } = await withMona({ isExpected: false, mayOpen: true })

    expect((await signIn()).status).toBe(303)
    expect((await browse('/')).status).toBe(200)
    expect((await browse('/mona/harbour')).status).toBe(404)
  })

  it('may have said no at GitHub', async () => {
    const { goToGitHub, browse, logged } = await withMona()
    const { status, page } = await browse(await goToGitHub(undefined, 'error=access_denied'))

    expect(status).toBe(403)
    expect(page).toContain('for that was not allowed there')
    expect(buttonIn(page)).toBe('/_/sign-in?to=%2Fmona%2Fharbour%2F1')
    expect(logged).toEqual([])
  })

  it('hears that GitHub sent them back for another reason', async () => {
    const { goToGitHub, browse, logged } = await withMona()
    const { status } = await browse(await goToGitHub(undefined, 'error=application_suspended'))

    expect(status).toBe(502)
    expect(logged).toMatchObject([{ level: 'error', why: 'application_suspended' }])
  })

  it('hears that GitHub did not answer, and that is written down', async () => {
    const { signIn, logged } = await withMona({ says: null })
    const { status, page } = await signIn()

    expect(status).toBe(502)
    expect(page).toContain('GitHub did not say who you are. That is written down here.')
    expect(logged).toEqual([
      {
        level: 'error',
        what: 'GitHub did not say who somebody is',
        why: 'incorrect_client_credentials',
      },
    ])
  })

  it('may come back in another browser, too late, or twice', async () => {
    const { goToGitHub, browse, jar } = await withMona()
    const back = await goToGitHub()
    const kept = new Map(jar)
    jar.clear()

    const { status, page } = await browse(back)
    expect(status).toBe(400)
    expect(page).toContain('That took too long, or began elsewhere.')
    expect(buttonIn(page)).toBe('/_/sign-in?to=%2F')

    for (const [name, value] of kept) jar.set(name, value)
    expect((await browse(back)).status).toBe(303)
    expect((await browse(back)).status).toBe(400)
  })
})

const out = (where: string): RequestInit => ({
  method: 'POST',
  body: new URLSearchParams({ where }),
  headers: { origin: host },
})

const passIn = (page: string) => String(/ data-pass="([\da-f]{64})"/.exec(page)?.[1])
const show = (pass: string, headers: HeadersInit = { origin: host }): [string, RequestInit] => [
  '/_/let-in',
  { method: 'POST', body: new URLSearchParams({ pass }), headers },
]

/** Signs in within a window, and gives the pass that it has for the frame. */
const withPass = async () => {
  const opened = await withMona()
  await opened.browse(await opened.goToGitHub('/_/sign-in?to=%2F_%2Flet-in'))
  const pass = passIn((await opened.browse('/_/let-in')).page)
  opened.jar.clear()
  opened.logged.length = 0
  return { ...opened, pass }
}

describe('a frame of other software', () => {
  const framed = { 'sec-fetch-dest': 'iframe' }
  it('has a window sign in for it', async () => {
    const { browse } = await withMona()
    const { page } = await browse('/mona/harbour/1', { headers: framed })

    expect(buttonIn(page)).toBe('/_/sign-in?to=%2F_%2Flet-in')
    expect(page).toMatch(/ target="_blank" rel="opener"/)
    expect(page).toContain('<script type="module" src="/_/way-in.js"></script>')
  })

  it('is let in by the pass of that window, once', async () => {
    const { browse, jar, pass, logged } = await withPass()

    expect(await browse(...show(pass))).toMatchObject({ status: 204, page: '' })
    expect([...jar.keys()]).toEqual(['__Host-reflex-framed'])
    expect(logged).toEqual([{ level: 'info', what: 'somebody signed in, in a frame', who: 583231 }])
    expect((await browse('/mona/harbour/1', { headers: framed })).page).toContain(
      'Signed in as mona',
    )

    jar.clear()
    expect(await browse(...show(pass))).toMatchObject({
      status: 401,
      page: 'This pass is no good.',
    })
    expect(jar.size).toBe(0)
  })

  it('is not let in without one, or from elsewhere', async () => {
    const { browse, pass, logged } = await withPass()

    expect((await browse(...show(''))).status).toBe(401)
    expect((await browse(...show(pass, {}))).status).toBe(404)
    expect((await browse(...show(pass, { origin: 'https://desk.example' }))).status).toBe(403)
    expect(logged).toEqual([
      { level: 'warn', what: 'a frame showed a pass that is no good' },
      { level: 'warn', what: 'a page of another site spoke for a project' },
    ])
  })

  it('gets no pass from a window that is not signed in', async () => {
    const { browse } = await withMona()
    const { status, page } = await browse('/_/let-in')

    expect(status).toBe(401)
    expect(buttonIn(page)).toBe('/_/sign-in?to=%2F_%2Flet-in')
    expect(page).not.toContain('data-pass')
  })
})

describe('signing out', () => {
  it('is asked on a page of its own', async () => {
    const { signIn, browse } = await withMona()
    await signIn()
    const { status, page } = await browse('/_/sign-out')

    expect(status).toBe(200)
    expect(page).toContain('You are signed in as mona.')
    expect(page.match(/name="where" value="\w+"/g)).toEqual([
      'name="where" value="here"',
      'name="where" value="everywhere"',
    ])
  })

  it.each([
    ['here', 200],
    ['everywhere', 401],
  ])('%s ends this session, and elsewhere a page answers %i', async (where, elsewhere) => {
    const { signIn, browse, jar, logged } = await withMona()
    await signIn()
    const other = new Map(jar)
    jar.clear()
    await signIn()
    const mine = new Map(jar)
    logged.length = 0

    const { status, to } = await browse('/_/sign-out', out(where))
    expect([status, to, jar.size]).toEqual([303, '/', 0])
    expect(logged).toEqual([{ level: 'info', what: 'somebody signed out', who: 583231 }])
    const statusWith = async (cookies: Map<string, string>) => {
      jar.clear()
      for (const [name, value] of cookies) jar.set(name, value)
      return (await browse('/mona/harbour')).status
    }
    expect(await statusWith(mine)).toBe(401)
    expect(await statusWith(other)).toBe(elsewhere)
  })

  it('leaves everybody else in when too much is sent along', async () => {
    const { signIn, browse } = await withMona()
    await signIn()

    expect((await browse('/_/sign-out', out('a'.repeat(2000)))).status).toBe(303)
  })

  it('leads whoever is not signed in to the first page', async () => {
    const { browse } = await withMona()

    expect(await browse('/_/sign-out')).toMatchObject({ status: 303, to: '/' })
  })
})

describe('the addresses of signing in', () => {
  it('are nothing where nobody can sign in', async () => {
    for (const path of ['/_/sign-in', '/_/signed-in', '/_/sign-out', '/_/let-in'])
      expect(await open().ask(path, { headers: key })).toEqual([404, 'There is nothing here.'])
  })

  it('are only read, and any other is nothing', async () => {
    const { browse } = await withMona()
    const headers = { origin: host }

    expect((await browse('/_/sign-in', { method: 'POST', headers })).status).toBe(404)
    expect((await browse('/_/sign-out', { method: 'PUT', headers })).status).toBe(404)
    expect((await browse('/_/other')).status).toBe(404)
  })
})
