import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { mona, open, visit, vocabulary } from './try-door.ts'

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
