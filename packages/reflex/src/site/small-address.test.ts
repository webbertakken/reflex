import { Strangers, type Noted } from '@reflex/strangers'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SmallAddress, type Around, type Site } from './small-address.ts'

const NOON = Date.UTC(2026, 11, 26, 12)
const DAY = 86_400_000

const visit = { version: '4.8.1', by: 'person', runs: 1, visitor: true }
const opened = { version: '4.8.1', by: 'person', events: [['page', 'open', 'timetable']] }

/** As many bytes of what a page may tell. */
const long = (bytes: number) => JSON.stringify(opened).padEnd(bytes)

type Asked = {
  readonly method?: string
  readonly told?: unknown
  readonly headers?: Record<string, string>
  /** What a browser says of the page that asks. An old one says nothing. */
  readonly fetchedFrom?: string | null
  readonly from?: string
  readonly path?: string
}

/** The site of a tram company, one browser that visits it, and a Reflex that keeps what it is sent. */
const tram = ({ site = {}, ...world }: { site?: Partial<Site> } & Partial<Around> = {}) => {
  const clock = { now: NOON }
  const reflex = { answers: (): Response => new Response(null, { status: 204 }) }
  const sent: Request[] = []
  const logged: Noted[] = []
  const jar = new Map<string, string>()
  const cookies = () => [...jar].map((one) => one.join('=')).join('; ')

  const address = SmallAddress.of(
    { reflex: 'https://reflex.example/tram', key: 'a site', ...site },
    {
      fetch: async (to, init) => {
        sent.push(new Request(to, init))
        return reflex.answers()
      },
      now: () => clock.now,
      strangers: Strangers.count(() => clock.now),
      note: (noted) => logged.push(noted),
      patience: 1000,
      ...world,
    },
  )

  const ask = async ({
    method = 'POST',
    told,
    headers = {},
    fetchedFrom = 'same-origin',
    from = '192.0.2.1',
    path = '/reflex',
  }: Asked) => {
    const answer = await address(
      new Request(`https://tram.example${path}`, {
        method,
        headers: {
          ...(fetchedFrom !== null && { 'sec-fetch-site': fetchedFrom }),
          ...(jar.size > 0 && { cookie: cookies() }),
          ...headers,
        },
        ...(told !== undefined && { body: typeof told === 'string' ? told : JSON.stringify(told) }),
      }),
      from,
    )
    for (const set of answer.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(set) ?? []
      if (set.includes('; Max-Age=0;')) jar.delete(name)
      else jar.set(name, value)
    }
    return answer
  }

  return {
    clock,
    reflex,
    sent,
    logged,
    ask,
    said: async (asked: Asked) => {
      const answer = await ask(asked)
      return [answer.status, await answer.text()]
    },
    passedOn: () => Promise.all(sent.map((request): Promise<unknown> => request.json())),
    cookies,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('what a page tells', () => {
  it('goes to the project at Reflex, with the key of the site and nothing of the visitor', async () => {
    const { ask, sent, passedOn } = tram()
    const headers = { 'user-agent': 'Safari 26.1', referer: 'https://tram.example/timetable' }
    const answer = await ask({ told: opened, headers: { cookie: 'session=secret', ...headers } })

    expect([answer.status, answer.headers.get('set-cookie')]).toEqual([204, null])
    expect(await passedOn()).toEqual([{ place: 'browser', ...opened }])
    expect(sent.map(({ url, method }) => [url, method])).toEqual([
      ['https://reflex.example/tram', 'POST'],
    ])
    expect(Object.fromEntries(sent[0]?.headers ?? [])).toEqual({
      authorization: 'Bearer a site',
      'content-type': 'application/json',
    })
  })

  it('goes without a key to a Reflex at home', async () => {
    const { ask, sent } = tram({ site: { key: null } })
    await ask({ told: opened })

    expect(sent[0]?.headers.has('authorization')).toBe(false)
  })

  it.each([
    [{ ...opened, place: 'server' }, 'it has an unknown field'],
    [{ ...opened, logs: [] }, 'it has an unknown field'],
    [{ ...visit, visitor: { day: '2026-12-26', tells: [] } }, 'visitor has to be true'],
    [{ by: 'person' }, 'version'],
    ['a word of a visitor', 'it has to be JSON'],
  ])('is refused when it holds what no page may tell: %j', async (told, why) => {
    const { said, sent, logged } = tram()
    const [status, words] = await said({ told })

    expect(status).toBe(400)
    expect(words).toContain(why)
    expect(sent).toEqual([])
    expect(logged).toEqual([{ level: 'warn', what: 'what a page told was refused', why: words }])
  })

  it('is taken up to 64 KB', async () => {
    const { said, sent, logged } = tram()

    expect(await said({ told: long(65_536) })).toEqual([204, ''])
    expect(await said({ told: long(65_537) })).toEqual([413, 'This takes at most 64 KB.'])
    expect(sent).toHaveLength(1)
    expect(logged).toEqual([{ level: 'warn', what: 'a page told too much' }])
  })
})

describe('a visit', () => {
  it('passes on the words, by the clock of the site, and leaves the dates in the browser', async () => {
    const { ask, clock, passedOn, cookies } = tram()
    await ask({ told: visit })
    clock.now += DAY
    await ask({ told: visit })

    const passed = { place: 'browser', version: '4.8.1', by: 'person', runs: 1 }
    expect(await passedOn()).toEqual([
      { ...passed, visitor: { day: '2026-12-26', tells: ['Day.New', 'Week.New', 'Month.New'] } },
      { ...passed, visitor: { day: '2026-12-27', tells: ['Day.Returning'] } },
    ])
    expect(cookies()).toBe('reflex=last=2026-12-27&first=2026-12&since=2026-12')
  })

  it('leaves a cookie for the small address alone, wherever that is', async () => {
    const { ask } = tram({ site: { path: '/counts' } })
    const answer = await ask({ told: visit, path: '/counts' })

    expect(answer.headers.get('set-cookie')).toContain('; Path=/counts; HttpOnly; Secure')
  })

  it('within the frame of another site leaves one that goes along there', async () => {
    const answer = await tram({ site: { isFramed: true } }).ask({ told: visit })

    expect(answer.headers.get('set-cookie')).toMatch(/; SameSite=None; Partitioned$/)
  })

  it('leaves a cookie for the path that the browser asks, when a proxy asks another', async () => {
    const { ask } = tram({ site: { path: '/counts', seenAt: '/x/counts' } })
    const answer = await ask({ told: visit, path: '/counts' })

    expect([answer.status, answer.headers.get('set-cookie')]).toEqual([
      204,
      expect.stringContaining('; Path=/x/counts; '),
    ])
  })

  it.each(['pipeline', 'agent', 'test'])(
    'of a %s is no visitor, and sets no cookie',
    async (by) => {
      const { ask, passedOn, cookies } = tram()
      await ask({ told: { ...visit, by } })

      expect(await passedOn()).toEqual([{ place: 'browser', version: '4.8.1', by, runs: 1 }])
      expect(cookies()).toBe('')
    },
  )

  it('is told again when Reflex did not take it the first time', async () => {
    const { ask, reflex, passedOn, cookies } = tram()
    const { answers } = reflex
    reflex.answers = () => new Response(null, { status: 503 })
    await ask({ told: visit })
    expect(cookies()).toBe('')

    reflex.answers = answers
    await ask({ told: visit })
    const [first, second] = await passedOn()
    expect(second).toEqual(first)
    expect(cookies()).not.toBe('')
  })
})

describe('a robot', () => {
  it.each([
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; Yahoo! Slurp Spider)',
    'some crawler',
  ])('that says so counts for nothing: %s', async (name) => {
    const { said, sent, cookies } = tram()

    expect(await said({ told: visit, headers: { 'user-agent': name } })).toEqual([204, ''])
    expect([sent, cookies()]).toEqual([[], ''])
  })

  it('is not taken for a phone named Cubot', async () => {
    const { ask, sent } = tram()
    await ask({ told: visit, headers: { 'user-agent': 'Mozilla/5.0 (Linux; CUBOT X70)' } })

    expect(sent).toHaveLength(1)
  })
})

describe('the switch', () => {
  it('is on until somebody turns it off, and then nothing is passed on', async () => {
    const { ask, said, sent, cookies } = tram()
    await ask({ told: visit })
    expect(await said({ method: 'GET' })).toEqual([200, 'on'])

    expect(await said({ method: 'PUT', told: 'off' })).toEqual([204, ''])
    expect(await said({ method: 'GET' })).toEqual([200, 'off'])
    const answer = await ask({ told: visit })

    expect([answer.status, sent.length]).toEqual([204, 1])
    expect(cookies()).toBe('reflex-off=yes')
    expect(answer.headers.get('set-cookie')).toContain('reflex-off=yes; Max-Age=34560000')
  })

  it('is asked anew each time, so no answer is kept', async () => {
    const { headers } = await tram().ask({ method: 'GET' })

    expect(headers.get('cache-control')).toBe('no-store')
  })

  it('makes a visitor new when it is turned on again', async () => {
    const { ask, said, cookies } = tram()
    await ask({ method: 'PUT', told: 'off' })
    await ask({ method: 'PUT', told: 'on' })

    expect(cookies()).toBe('')
    expect(await said({ method: 'GET' })).toEqual([200, 'on'])
  })

  it('leaves the dates alone when it was on already', async () => {
    const { ask, cookies } = tram()
    await ask({ told: visit })
    const dates = cookies()
    await ask({ method: 'PUT', told: 'on' })

    expect(cookies()).toBe(dates)
  })

  it('knows no third way', async () => {
    const { said, logged } = tram()

    expect(await said({ method: 'PUT', told: 'maybe' })).toEqual([400, 'it has to be on or off'])
    expect(await said({ method: 'PUT', told: ' '.repeat(65_537) })).toEqual([
      400,
      'it has to be on or off',
    ])
    expect(logged[0]).toMatchObject({ what: 'the switch was refused' })
  })
})

describe('who may ask', () => {
  it.each([
    ['cross-site', {}, 403],
    ['same-site', {}, 403],
    ['none', {}, 204],
    ['same-origin', { origin: 'http://inside:8080' }, 204],
  ])('is a page of the site itself: %s %j', async (fetchedFrom, headers, status) => {
    const { ask, sent } = tram()

    expect((await ask({ told: opened, headers, fetchedFrom })).status).toBe(status)
    expect(sent).toHaveLength(status === 204 ? 1 : 0)
  })

  it.each([
    ['https://tram.example', 204],
    ['http://tram.example', 204],
    ['https://elsewhere.example', 403],
    ['null', 403],
    [null, 204],
  ])('is told by its origin %s in an older browser', async (origin, status) => {
    const headers = origin === null ? {} : { origin }
    const answer = await tram().ask({ told: opened, headers, fetchedFrom: null })

    expect(answer.status).toBe(status)
  })

  it('may ask 60 times a minute from one address, whatever it asks', async () => {
    const { ask, said, clock, logged } = tram()
    clock.now += 20_000
    for (let nth = 0; nth < 60; nth++) await ask({ method: 'GET' })

    const answer = await ask({ told: opened })
    expect([answer.status, answer.headers.get('retry-after')]).toEqual([429, '40'])
    expect(await answer.text()).toBe('This takes 60 requests a minute.')
    expect(logged).toEqual([
      { level: 'warn', what: 'one address sent more than there may be in a minute' },
    ])
    expect(await said({ method: 'GET', from: '192.0.2.2' })).toEqual([200, 'on'])
  })

  it.each([
    [{ path: '/reflex/' }, 404, null],
    [{ method: 'DELETE' }, 405, 'GET, POST, PUT'],
  ])('finds nothing elsewhere: %j', async (asked, status, allow) => {
    const answer = await tram().ask(asked)
    expect([answer.status, answer.headers.get('allow')]).toEqual([status, allow])
  })
})

describe('when Reflex does not take it', () => {
  it('says so where the site wants it', async () => {
    const noted: Noted[] = []
    const { ask, reflex, logged } = tram({ site: { note: (one) => noted.push(one) } })
    reflex.answers = () => new Response(null, { status: 503 })
    await ask({ told: visit })

    expect(noted).toMatchObject([{ level: 'error', what: 'Reflex did not take what a page told' }])
    expect(logged).toEqual([])
  })

  it('says what Reflex refused, for that is for the makers to mend', async () => {
    const { said, reflex, logged } = tram()
    reflex.answers = () => new Response('events.0 has to be an event', { status: 400 })

    expect(await said({ told: opened })).toEqual([400, 'events.0 has to be an event'])
    expect(logged).toEqual([
      { level: 'warn', what: 'what a page told was refused', why: 'events.0 has to be an event' },
    ])
  })

  it('goes by the road of the site where it has one of its own', async () => {
    const asked: string[] = []
    const { said, sent } = tram({
      site: {
        fetch: async (address, { method, headers }) => {
          asked.push(`${method} ${address} ${headers['authorization']}`)
          return new Response(null, { status: 204 })
        },
      },
    })

    expect(await said({ told: opened })).toEqual([204, ''])
    expect(asked).toEqual(['POST https://reflex.example/tram Bearer a site'])
    expect(sent).toEqual([])
  })

  it('says to nobody but the makers what Reflex left out, for the rest was taken', async () => {
    const { said, reflex, logged } = tram()
    const why = 'Left out: events.0 has to be an event of the vocabulary. All else is taken.'
    reflex.answers = () => new Response(why)

    expect(await said({ told: opened })).toEqual([204, ''])
    expect(logged).toEqual([
      { level: 'warn', what: 'something of what a page told was left out', why },
    ])
  })

  it.each([302, 404, 429, 500])('says so, and logs that it answered %i', async (status) => {
    const { said, reflex, logged } = tram()
    reflex.answers = () => new Response('of no use to a visitor', { status })

    expect(await said({ told: opened })).toEqual([502, 'Reflex did not take this.'])
    expect(logged).toEqual([
      {
        level: 'error',
        what: 'Reflex did not take what a page told',
        why: `it answered ${status}`,
      },
    ])
  })

  it('follows it to no other address, for the key goes along', async () => {
    const { ask, sent } = tram()
    await ask({ told: opened })

    expect(sent[0]?.redirect).toBe('manual')
  })

  it('stops waiting for it', async () => {
    const { said, logged } = tram({
      patience: 5,
      fetch: (_, { signal }) =>
        new Promise((__, fails) => {
          signal?.addEventListener('abort', () => fails(new Error(String(signal.reason))))
        }),
    })

    expect(await said({ told: opened })).toEqual([502, 'Reflex did not take this.'])
    expect(logged[0]?.why).toContain('TimeoutError')
  })

  it('never throws, for that may stop the server of the site', async () => {
    const { said, logged } = tram({
      now: () => {
        throw new Error('no clock')
      },
    })

    expect(await said({ told: opened })).toEqual([500, 'Something broke.'])
    expect(logged).toEqual([{ level: 'error', what: 'something broke', why: 'Error: no clock' }])
  })
})

/** As a site does that calls all of it for each request. */
const askAnew = async () => {
  const address = SmallAddress.of({ reflex: 'https://reflex.example/tram', key: null })
  const request = new Request('https://tram.example/reflex', {
    method: 'POST',
    body: JSON.stringify(visit),
  })
  return (await address(request, '192.0.2.9')).status
}

describe('the count of one address', () => {
  it('goes as far as the site says, where many people share one', async () => {
    const { ask } = tram({ site: { mostAMinute: 2 } })
    const answers = [
      await ask({ told: visit }),
      await ask({ told: visit }),
      await ask({ told: visit }),
    ]

    expect(answers.map(({ status }) => status)).toEqual([204, 204, 429])
    expect(await answers[2]?.text()).toBe('This takes 2 requests a minute.')
  })

  it('goes on when a site makes the function anew for each request', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }))

    const statuses = await Promise.all(Array.from({ length: 200 }, askAnew))
    expect(new Set(statuses)).toEqual(new Set([204, 429]))
  })
})
