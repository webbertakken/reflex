import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'
import { host, withMona } from './try-sign-in.ts'

const runner = { authorization: 'Bearer a key' }

const told = (words: string) =>
  v.parse(
    v.object({
      makers: v.pipe(v.string(), v.regex(/^reflex-makers-[\da-f]{64}$/)),
      sites: v.pipe(v.string(), v.regex(/^reflex-sites-[\da-f]{64}$/)),
    }),
    JSON.parse(words),
  )

/** A hosted Reflex, and whoever runs it. */
const running = (setting = {}) => {
  const reflex = open(setting)
  const setUp = (body?: unknown, headers: HeadersInit = runner, path = '/hubot') =>
    reflex.ask(path, {
      method: 'PUT',
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  return { ...reflex, setUp }
}

// docs/specs/014-accounts/accounts.md, "What whoever runs this Reflex does"
describe('whoever runs this Reflex', () => {
  it('opens an account, and hears its two keys once', async () => {
    const { setUp, ask, put, logged } = running()
    const [status, words] = await setUp()
    const keys = told(words)
    const makers = { authorization: `Bearer ${keys.makers}` }
    logged.length = 0

    expect(status).toBe(201)
    expect(
      await ask('/hubot/tram', {
        method: 'PUT',
        body: JSON.stringify(vocabulary),
        headers: makers,
      }),
    ).toEqual([204, ''])
    expect((await ask('/', { headers: makers }))[1]).toContain('| hubot/tram |')
    expect(await put(vocabulary, makers)).toEqual([404, 'There is nothing here.'])
    expect(logged).toEqual([
      { level: 'info', what: 'a vocabulary was published', project: 'hubot/tram' },
    ])
  })

  it('names who is in it, and how much it may use', async () => {
    const { setUp, accounts, logged } = running()
    const most = { projects: 40, messages: 5_000_000 }

    expect((await setUp({ people: [{ number: 480938, name: 'hubot' }], most }))[0]).toBe(201)
    expect(accounts.seenBy(480938)).toMatchObject([{ name: 'hubot' }])
    expect(logged).toEqual([{ level: 'info', what: 'an account was opened', account: 'hubot' }])
    expect(await setUp({ most: { projects: 50 } })).toEqual([204, ''])
    expect(accounts.whole('hubot', 0).most).toEqual({ ...most, projects: 50 })
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'what an account may use was set',
      account: 'hubot',
    })
  })

  it('opens none that is there already, whatever else is said of it', async () => {
    const { setUp, accounts } = running()
    const taken = [409, 'Nothing changed: somebody has the name mona already.']

    expect(await setUp(undefined, runner, '/mona')).toEqual(taken)
    expect(await setUp({ people: [], most: { projects: 1 } }, runner, '/mona')).toEqual(taken)
    expect(accounts.whole('mona', 0).most.projects).toBe(20)
  })

  it.each([
    [
      { people: [{ number: 'mona', name: 'mona' }] },
      'people.0.number has to be a number of GitHub, such as 583231',
    ],
    [{ people: [{ number: 583231, name: 'a b' }] }, 'people.0.name has to be a name at GitHub'],
    [{ most: { messages: 0 } }, 'most.messages has to be a whole number, of at least 1'],
    [{ key: 'mine' }, 'it has an unknown field: key'],
  ])('is told what is wrong with %j', async (body, wrong) => {
    expect(await running().setUp(body)).toEqual([400, wrong])
  })

  it('says no more of an account than fits in 32 KB', async () => {
    expect(await running().setUp('a'.repeat(32 * 1024))).toEqual([413, 'This takes at most 32 KB.'])
  })

  it('reads nothing with that key, and sends nothing for anybody', async () => {
    const { ask, put } = running()
    await put(vocabulary)

    for (const path of ['/', '/queue', '/mona/harbour', '/mona/harbour/queue'])
      expect(await ask(path, { headers: runner })).toHaveProperty('0', 401)
    expect(await put(vocabulary, runner)).toHaveProperty('0', 401)
  })

  it('is nobody without that key', async () => {
    const { setUp, accounts } = running()

    for (const headers of [{}, mona, { authorization: 'Bearer another' }])
      expect(await setUp({}, headers)).toEqual([401, 'This takes the key of its makers.'])
    expect(await running({ key: null }).setUp({}, { authorization: 'Bearer null' })).toHaveProperty(
      '0',
      401,
    )
    expect(accounts.takes('hubot', 'harbour')).toBeNull()
  })

  it('has nothing to open at home', async () => {
    const { setUp } = running({ atHome: true })

    expect(await setUp({ most: { projects: 1 } })).toEqual([400, expect.stringMatching(/^users /)])
  })
})

/** Mona's harbour has an error in its step "pull", and hubot's one in its step "moor". */
const both = async () => {
  const reflex = open()
  reflex.openAccount('hubot')
  const hubot = { authorization: "Bearer hubot's key" }
  const ask = (path: string, headers: HeadersInit, method = 'GET', body?: unknown) =>
    reflex.ask(path, {
      method,
      headers,
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
  for (const [account, headers, step] of [
    ['mona', mona, 'pull'],
    ['hubot', hubot, 'moor'],
  ] as const) {
    await ask(`/${account}/harbour`, headers, 'PUT', { ...vocabulary, steps: [step] })
    await ask(`/${account}/harbour`, {}, 'POST', { ...visit, errors: [{ step }] })
  }
  return { ...reflex, hubot, ask }
}

/** Somebody who is signed in to a hosted Reflex, on the page of mona's account. */
const signedIn = async (setting: Parameters<typeof withMona>[0] = {}) => {
  const reflex = await withMona(setting)
  await reflex.signIn()
  reflex.logged.length = 0
  const does = (fields: Record<string, string>, path = '/mona') =>
    reflex.browse(path, {
      method: 'POST',
      body: new URLSearchParams(fields),
      headers: { origin: host },
    })
  return { ...reflex, does }
}

const secretIn = (page: string): string =>
  String(/<pre[^>]*>((?:reflex|whsec).*?)<\/pre>/.exec(page)?.[1])

// docs/specs/014-accounts/accounts.md, "Its page"
describe('the page of an account', () => {
  it('is there for its people and its agents, and for nobody else', async () => {
    const { browse, ask, openAccount } = await signedIn()
    openAccount('hubot')

    const { status, page } = await browse('/mona')
    expect(status).toBe(200)
    expect(page).toContain('<h1>One project in mona.</h1>')
    expect(await ask('/mona', { headers: mona })).toEqual([
      200,
      expect.stringMatching(
        /^# One project in mona\.\n\nOne person in it\. The last message came just now\.\n/,
      ),
    ])
    expect(await browse('/hubot')).toMatchObject({ status: 404, page: 'There is nothing here.' })
    expect(await browse('/nobody')).toMatchObject({ status: 404, page: 'There is nothing here.' })
    expect(await ask('/mona', { headers: { authorization: "Bearer mona's site" } })).toHaveProperty(
      '0',
      401,
    )
    expect(await ask('/mona', { headers: runner })).toHaveProperty('0', 401)
    expect(await ask('/mona')).toHaveProperty('0', 401)
  })

  it('stands in the place of the first page until there is a project', async () => {
    const reflex = open()

    expect(await reflex.ask('/', { headers: mona })).toEqual([
      200,
      expect.stringMatching(/^# No project in mona yet\.\n/),
    ])
    await reflex.put(vocabulary)
    expect((await reflex.ask('/', { headers: mona }))[1]).toMatch(/^# No message came yet\.\n/)
  })

  it('shows a key once, which opens the account from then on', async () => {
    const { does, browse, ask, logged } = await signedIn()
    const { status, page, headers } = await does({ does: 'key', of: 'makers' })
    const key = secretIn(page)

    expect(status).toBe(200)
    expect(headers.get('cache-control')).toBe('no-store')
    expect(key).toMatch(/^reflex-makers-[\da-f]{64}$/)
    expect(
      await ask('/mona/harbour/1', { headers: { authorization: `Bearer ${key}` } }),
    ).toHaveProperty('0', 200)
    expect(await ask('/mona/harbour/1', { headers: mona })).toHaveProperty('0', 200)
    expect((await browse('/mona')).page).not.toContain('reflex-makers-')
    expect(logged).toEqual([
      { level: 'info', what: 'somebody changed an account: key', account: 'mona', who: 583231 },
    ])

    expect(await does({ does: 'end old keys', of: 'makers' })).toMatchObject({
      status: 303,
      to: '/mona#keys',
    })
    expect(await ask('/mona/harbour/1', { headers: mona })).toHaveProperty('0', 401)
  })

  it('names who hears of a new task, and shows once what that is signed with', async () => {
    const { does, accounts } = await signedIn()
    const { status, page } = await does({ does: 'listen', address: 'https://relay.example/' })
    const object = String(accounts.whole('mona', now).projects[0]?.object)

    expect(status).toBe(200)
    expect(secretIn(page)).toMatch(/^whsec_[\w+/]{43}=$/)
    expect(accounts.heard(object)?.listener).toEqual({
      address: 'https://relay.example/',
      secret: secretIn(page),
    })
    expect(await does({ does: 'listen', address: '' })).toMatchObject({
      status: 303,
      to: '/mona#listener',
    })
    expect(accounts.heard(object)?.listener).toBeNull()
  })

  it('lets somebody in and out again', async () => {
    const { does, accounts } = await signedIn()
    const expected = () => accounts.whole('mona', now).expected.map(({ name }) => name)

    expect(await does({ does: 'let in', name: 'hubot' })).toMatchObject({
      status: 303,
      to: '/mona#people',
    })
    expect(expected()).toEqual(['hubot'])
    await does({ does: 'expect no more', name: 'hubot' })
    expect(expected()).toEqual([])

    await does({ does: 'let in', name: 'hubot' })
    accounts.greet({ number: 480938, name: 'hubot' }, now)
    expect(await does({ does: 'take out', number: '480938' })).toMatchObject({ to: '/mona#people' })
    expect(accounts.seenBy(480938)).toEqual([])
  })

  it('is gone for whoever leaves it', async () => {
    const { does, accounts, browse } = await signedIn()
    accounts.letIn('mona', 'hubot', now)
    accounts.greet({ number: 480938, name: 'hubot' }, now)

    expect(await does({ does: 'take out', number: '583231' })).toMatchObject({
      status: 303,
      to: '/',
    })
    expect((await browse('/mona')).status).toBe(401)
  })

  it('says in its place why nothing changed', async () => {
    const { does, logged } = await signedIn()

    const { status, page } = await does({ does: 'take out', number: '583231' })

    expect(status).toBe(409)
    expect(page).toMatch(
      /<h2 id="people">People<\/h2>\s*<p class="wrong" role="alert">Nothing changed: the last one cannot be taken out/,
    )
    expect(logged).toEqual([
      {
        level: 'warn',
        what: 'somebody changed an account: take out',
        account: 'mona',
        who: 583231,
        why: 'the last one cannot be taken out, for nobody could come in any more',
      },
    ])
  })

  it('changes for a person alone, by a form that can be read', async () => {
    const { does, ask } = await signedIn()
    const body = 'does=key&of=makers'

    expect(await ask('/mona', { method: 'POST', body, headers: mona })).toEqual([
      403,
      'Only a person who is signed in does this.',
    ])
    expect(await ask('/mona', { method: 'DELETE', headers: mona })).toEqual([
      405,
      'An account is read, and changed by a form.',
    ])
    expect(await does({ does: 'sell' })).toMatchObject({ status: 400 })
    expect(await does({ does: 'a'.repeat(5000) })).toMatchObject({ status: 413 })
  })
})

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('whoever ends something', () => {
  it('types the name of a project, which is on no other page from then on', async () => {
    const { does, browse, ask, clock, logged } = await signedIn()

    expect(await does({ does: 'end', what: 'mona/harbour' })).toMatchObject({
      status: 303,
      to: '/mona#ending',
    })
    // An isolate remembers for a minute where messages go.
    clock.now += 60_000
    for (const path of ['/mona/harbour', '/mona/harbour/1', '/mona/harbour/kept.json'])
      expect(await browse(path)).toMatchObject({ status: 404 })
    expect(await ask('/mona/harbour', { method: 'POST', body: JSON.stringify(visit) })).toEqual([
      404,
      'There is no such project here.',
    ])
    expect((await browse('/mona')).page).toContain('It was ended, and is gone for good about')
    expect(logged[0]).toEqual({
      level: 'info',
      what: 'somebody changed an account: end',
      account: 'mona',
      who: 583231,
      project: 'mona/harbour',
    })

    expect(await does({ does: 'take back', what: 'mona/harbour' })).toMatchObject({ status: 303 })
    expect((await browse('/mona/harbour/1')).status).toBe(200)
  })

  it('types the name of the account, which is only a way back from then on', async () => {
    const { does, browse, ask, put, clock } = await signedIn()
    await does({ does: 'end', what: 'mona' })
    clock.now += 60_000

    for (const path of ['/', '/mona']) {
      const { status, page } = await browse(path)
      expect(status).toBe(200)
      expect(page).toContain('<h1>mona was ended.</h1>')
      expect(page).not.toContain('harbour')
    }
    expect((await browse('/mona?as=text')).page).toMatch(/^# mona was ended\.\n/)
    expect(await browse('/mona/harbour')).toMatchObject({ status: 404 })
    expect(await ask('/mona', { headers: mona })).toHaveProperty('0', 401)
    expect(await put(vocabulary)).toHaveProperty('0', 401)
    for (const act of [
      { does: 'key', of: 'makers' },
      { does: 'let in', name: 'hubot' },
      { does: 'end', what: 'mona/harbour' },
      { does: 'take back', what: 'mona/harbour' },
    ]) {
      const { status, page } = await does(act)
      expect(status).toBe(409)
      expect(page).toContain('Nothing changed: mona was ended, and can only be taken back.')
    }

    expect(await does({ does: 'take back', what: 'mona' })).toMatchObject({ status: 303 })
    expect((await browse('/mona/harbour/1')).status).toBe(200)
    expect((await ask('/mona', { headers: mona }))[0]).toBe(200)
  })

  it.each([
    ['harbour', 'it has to be mona, or mona/ and the name of a project'],
    ['hubot', 'it has to be mona, or mona/ and the name of a project'],
    ['hubot/harbour', 'it has to be mona, or mona/ and the name of a project'],
    ['mona/harbour/1', 'it has to be mona, or mona/ and the name of a project'],
    ['mona/tram', 'there is no mona/tram'],
  ])('is told that %s is nothing to end here', async (what, why) => {
    const { does, openAccount, browse } = await signedIn()
    openAccount('hubot')

    const { status, page } = await does({ does: 'end', what })

    expect(status).toBe(409)
    expect(page).toMatch(/<h2 id="ending">Ending<\/h2>\s*<p class="wrong" role="alert">/)
    expect(page).toContain(`Nothing changed: ${why}.`)
    expect((await browse('/mona/harbour/1')).status).toBe(200)
  })

  it('gives its name to nobody before it is gone', async () => {
    const { does, setUp } = { ...(await signedIn()), setUp: running().setUp }
    await does({ does: 'end', what: 'mona' })

    expect(await setUp(undefined, runner, '/mona')).toHaveProperty('0', 409)
  })
})

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('all that is kept of a project', () => {
  it('is a file for whoever is in the account, and for its agents', async () => {
    const { door, ask, browse, logged } = await signedIn()
    const answer = await door(new Request(`${host}/mona/harbour/kept.json`, { headers: mona }))

    expect(answer.headers.get('content-type')).toBe('application/json')
    expect(answer.headers.get('content-disposition')).toBe(
      'attachment; filename="mona-harbour-2026-12-26.json"',
    )
    expect(await answer.json()).toMatchObject({ problems: [{ number: 1, step: 'pull' }] })
    expect((await browse('/mona/harbour/kept.json')).status).toBe(200)
    expect(logged).toEqual([
      { level: 'info', what: 'somebody took along what is kept', project: 'mona/harbour' },
      {
        level: 'info',
        what: 'somebody took along what is kept',
        project: 'mona/harbour',
        who: 583231,
      },
    ])
    expect(await ask('/mona/harbour/kept.json')).toHaveProperty('0', 401)
    expect(await ask('/mona/tram/kept.json', { headers: mona })).toHaveProperty('0', 404)
  })

  it('is no file at home, where the database is one', async () => {
    const reflex = open({ atHome: true })
    await reflex.put(vocabulary, {})

    expect(await reflex.ask('/harbour/kept.json')).toHaveProperty('0', 404)
  })
})

// docs/specs/014-accounts/accounts.md, "Who may open one"
describe('somebody who may open an account', () => {
  const newcomer = { isExpected: false, mayOpen: true }

  it('does so on the first page that they see, by the name that they have at GitHub', async () => {
    const { browse, does, logged } = await signedIn({
      ...newcomer,
      says: { number: 583231, name: 'Mona_Lisa' },
    })
    const { status, page } = await browse('/')

    expect(status).toBe(200)
    expect(page).toMatch(/action="\/_\/account".* value="mona-lisa"/s)
    expect(await does({ name: ' mona-lisa ' }, '/_/account')).toMatchObject({
      status: 303,
      to: '/mona-lisa',
    })
    expect(logged).toEqual([
      { level: 'info', what: 'somebody opened an account', account: 'mona-lisa', who: 583231 },
    ])
    expect((await browse('/')).page).toContain('<h1>No project in mona-lisa yet.</h1>')
  })

  it.each([
    [{ name: 'mona' }, 'somebody has the name mona already'],
    [{ name: 'Mona L' }, 'the name has to be 1 to 40 small letters'],
    [{}, 'the name has to be 1 to 40 small letters'],
  ])('is told why it may not be %j', async (fields, why) => {
    const { does } = await signedIn(newcomer)

    const { status, page } = await does(fields, '/_/account')

    expect(status).toBe(409)
    expect(page).toContain(`Nothing changed: ${why}`)
  })

  it('may not send more than a name', async () => {
    const { does } = await signedIn(newcomer)

    expect(await does({ name: 'a'.repeat(5000) }, '/_/account')).toMatchObject({ status: 413 })
  })

  it('opens one, beside those that others let them in to', async () => {
    const { browse, does } = await signedIn({ mayOpen: true })

    expect((await browse('/mona')).page).toContain('<a href="/_/account">Open an account</a>')
    await does({ name: 'octocat' }, '/_/account')
    expect((await browse('/octocat')).page).not.toContain('Open an account')
    expect(await does({ name: 'octocat-2' }, '/_/account')).toMatchObject({ status: 404 })
  })

  it('is nobody whom whoever runs this Reflex did not name', async () => {
    const { browse, does, ask } = await signedIn()

    expect(await browse('/_/account')).toMatchObject({ status: 404 })
    expect(await does({ name: 'octocat' }, '/_/account')).toMatchObject({ status: 404 })
    expect(await ask('/_/account', { headers: mona })).toHaveProperty('0', 404)
  })
})

// docs/specs/014-accounts/accounts.md, "Apart from each other"
describe('two accounts with a project of the same name', () => {
  it('show each only its own, on every page of all projects', async () => {
    const { ask, hubot } = await both()

    for (const path of ['/', '/?find=', '/?find=harbour', '/?find=step', '/queue']) {
      const [, monas] = await ask(path, mona)
      const [, hubots] = await ask(path, hubot)
      expect(monas).not.toMatch(/hubot|moor/)
      expect(hubots).not.toMatch(/mona|pull/)
    }
  })

  it('answer each other as if nothing were there', async () => {
    const { ask, hubot } = await both()
    const asked: readonly (readonly [string, string, unknown?])[] = [
      ['GET', ''],
      ['PUT', '', vocabulary],
      ['GET', '/1'],
      ['POST', '/1', 'does=repair'],
      ['GET', '/1/errors'],
      ['POST', '/1/errors', 'does=why'],
      ['POST', '/trust', 'does=trust&kind=a+file'],
      ['PUT', '/maps/1.0.0/main.js', { version: 3, sources: [], mappings: '' }],
      ['GET', '/queue'],
      ['GET', '/kept.json'],
      ['POST', '/queue/1', 'does=take&agent=mender-1'],
    ]

    for (const [method, within, body] of asked) {
      const theirs = await ask(`/mona/harbour${within}`, hubot, method, body)
      const nobodys = await ask(`/nobody/harbour${within}`, hubot, method, body)
      expect(theirs, `${method} ${within}`).toEqual(nobodys)
      expect(theirs[0]).toBeGreaterThanOrEqual(400)
    }
    expect((await ask('/mona/harbour/1', mona))[1]).toContain('needs a person')
  })
})
