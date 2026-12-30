import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'
import { host, signedIn } from './try-sign-in.ts'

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
    expect((await ask('/', { headers: makers }))[1]).toContain(
      '- hubot/tram, new: It waits for its first message.',
    )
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

/** A form of which the words come once this is told, and that says when somebody waits for them. */
const heldBack = (fields: Record<string, string>) => {
  const [isAwaited, words] = [Promise.withResolvers<void>(), Promise.withResolvers<string>()]
  const body = new ReadableStream<Uint8Array>(
    {
      pull: async (controller) => {
        isAwaited.resolve()
        controller.enqueue(new TextEncoder().encode(await words.promise))
        controller.close()
      },
    },
    { highWaterMark: 0 },
  )
  const send = () => words.resolve(`${new URLSearchParams(fields)}`)
  return { body, isAwaited: isAwaited.promise, send }
}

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

const secretIn = (page: string): string =>
  String(/<pre[^>]*>((?:reflex|whsec).*?)<\/pre>/.exec(page)?.[1])

// docs/specs/014-accounts/accounts.md, "Its page"
describe('the page of an account', () => {
  it('is there for its people and its agents, and for nobody else', async () => {
    const { browse, ask, openAccount, clock } = await signedIn()
    clock.now += 24 * 3_600_000
    openAccount('hubot')

    const { status, page } = await browse('/mona')
    expect(status).toBe(200)
    expect(page).toMatch(/<h1><span class="its">mona\/<\/span>harbour has messages left\.<\/h1>/)
    expect(await ask('/mona', { headers: mona })).toEqual([
      200,
      expect.stringMatching(
        /^# mona\/harbour has messages left\.\n\nIt used under 1 % of its messages for December\./,
      ),
    ])
    for (const path of ['/hubot', '/nobody']) {
      const { status: none, page: says } = await browse(path)
      expect([none, says]).toEqual([
        404,
        expect.stringContaining('<h1>Nothing opens for you at this address.</h1>'),
      ])
    }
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
      expect.stringMatching(/^# Now tell your agent\.\n/),
    ])
    await reflex.put(vocabulary)
    expect((await reflex.ask('/', { headers: mona }))[1]).toMatch(/^# No message came yet\.\n/)
  })

  it('shows a key once, which opens the account from then on', async () => {
    const { does, browse, ask, logged, clock } = await signedIn()
    const { status, page, headers } = await does({ does: 'key', of: 'makers', after: `${now}` })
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

    clock.now += 1
    const again = await does({ does: 'key', of: 'makers', after: `${now - 1}` })
    expect(again.status).toBe(409)
    expect(again.page).toContain('a newer one was made since you loaded this page')

    expect(await does({ does: 'end old keys', of: 'makers' })).toMatchObject({
      status: 303,
      to: '/mona#keys',
    })
    expect(await ask('/mona/harbour/1', { headers: mona })).toHaveProperty('0', 401)
  })

  it('lets nobody in from the moment on in which a key that leaked is replaced', async () => {
    const { does, ask } = await signedIn()
    const leaked = { does: 'replace a leaked key', of: 'makers', after: `${now}` }
    const { status, page } = await does(leaked)

    expect(status).toBe(200)
    expect(page).toContain('The old one opens nothing any more.')
    expect(await ask('/mona/harbour/1', { headers: mona })).toHaveProperty('0', 401)
    expect(
      await ask('/mona/harbour/1', { headers: { authorization: `Bearer ${secretIn(page)}` } }),
    ).toHaveProperty('0', 200)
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
    expect(await does({ does: 'listen', address: 'https://relay.example/' })).toMatchObject({
      status: 409,
    })
    expect(accounts.heard(object)?.listener?.secret).toBe(secretIn(page))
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
    const out = await does({ does: 'take out', number: '480938' })
    expect(out.status).toBe(200)
    expect(out.page).toContain('A key that they saw still opens the account')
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
      /<div id="people">\s*<p class="wrong" role="alert">Nothing changed: the last one cannot be taken out/,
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
    const body = 'does=key&of=makers&after=0'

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

// docs/specs/014-accounts/accounts.md, "Who is in it"
describe('whoever is taken out', () => {
  it('changes nothing more, also by what they began to send before that', async () => {
    const { door, jar, accounts, openAccount } = await signedIn({ mayOpen: true })
    openAccount('hubot')
    accounts.letIn('mona', 'hubot', now)
    accounts.greet({ number: 480938, name: 'hubot' }, now)
    const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    const { body, isAwaited, send } = heldBack({ does: 'key', of: 'makers', after: `${now}` })
    const init = { method: 'POST', body, headers: { cookie, origin: host }, duplex: 'half' }

    const answer = door(new Request(`${host}/mona`, init))
    await isAwaited
    accounts.takeOut('mona', 583231)
    send()

    expect((await answer).status).toBe(404)
    expect(accounts.whole('mona', now).keys.makers?.olderUntil).toBeNull()
  })
})

describe('somebody who is in two accounts', () => {
  it('sees and changes both', async () => {
    const { browse, does, openAccount, accounts } = await signedIn()
    openAccount('hubot')
    accounts.letIn('hubot', 'mona', now)
    accounts.greet({ number: 583231, name: 'mona' }, now)

    for (const name of ['mona', 'hubot']) {
      expect((await browse(`/${name}`)).status).toBe(200)
      expect(await does({ does: 'let in', name: 'lisa' }, `/${name}`)).toMatchObject({
        status: 303,
      })
      const handed = await browse(`/${name}/tram`, {
        method: 'PUT',
        body: JSON.stringify(vocabulary),
        headers: { origin: host },
      })
      expect(handed.status).toBe(204)
    }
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
    expect((await browse('/')).page).toContain('<h1>Your first project is three steps away.</h1>')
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

    expect((await browse('/mona')).page).toContain(
      '<a href="/_/account">Open an account of your own</a>',
    )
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
