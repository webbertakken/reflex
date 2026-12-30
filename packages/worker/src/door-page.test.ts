import { createHash } from 'node:crypto'
import { Ledger, type FactAt } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import type { Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'

const key = mona
const person = { ...key, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' }
const host = 'https://reflex.example'

const agent = 'mender-1'
const kind = 'a file that is gone'
const lost = { words: "can't load [file]", owner: 'project', repair: kind }

/** A Reflex with one problem, mona/harbour/1. */
const withProblem = async () => {
  const sql = memory()
  const opened = open({ database: () => sql })
  await opened.put({ ...vocabulary, sentences: [lost] })
  await opened.post({ ...visit, errors: [{ step: 'pull', words: lost.words }] })
  opened.logged.length = 0

  const decide = async (path: string, form: Record<string, string>, headers: HeadersInit = key) => {
    const body = new URLSearchParams(form)
    const answer = await opened.door(new Request(host + path, { method: 'POST', body, headers }))
    return { status: answer.status, says: await answer.text(), to: answer.headers.get('location') }
  }
  const text = async () => (await opened.ask('/', { headers: key }))[1]
  const act = (number: number, does: Act) => {
    const outcome = Ledger.open(sql, { atHome: false }).kept()?.act(number, does, now)
    expect(outcome).toHaveProperty('task')
  }
  /** What an agent does with what was asked at the errors of the problem. */
  const wonder = (does: Act) => {
    const kept = Ledger.open(sql, { atHome: false }).kept()
    expect(kept?.actOnWhy({ problem: 1, name: 'errors' }, does, now)).toHaveProperty('task')
  }
  return { ...opened, decide, text, act, wonder }
}

// parts.md, "The text": at the same address, for whoever does not ask for a page in HTML.
describe('the first page for a person', () => {
  it('is HTML for whoever asks for that, and text for anybody else', async () => {
    const { door } = await withProblem()
    const typeFor = async (path: string, headers: HeadersInit) => {
      const answer = await door(new Request(host + path, { headers }))
      expect(answer.headers.get('vary')).toBe('accept')
      return answer.headers.get('content-type')
    }

    expect(await typeFor('/', person)).toBe('text/html; charset=utf-8')
    expect(await typeFor('/', { ...key, accept: '*/*' })).toBe('text/markdown; charset=utf-8')
    expect(await typeFor('/', key)).toBe('text/markdown; charset=utf-8')
    expect(await typeFor('/?as=text', person)).toBe('text/markdown; charset=utf-8')
  })

  it.each([
    ['/', 3],
    ['/mona/harbour/1', 3],
    // Nothing happened there yet, for which an agent gets words that look like words.
    ['/mona/harbour/happened', 3],
    ['/mona/harbour/field', 2],
    ['/_/happened', 2],
    ['/_/field', 2],
  ])('runs no script and shows no style but its own, whatever stands in %s', async (path, many) => {
    const { door } = await withProblem()
    const answer = await door(new Request(host + path, { headers: person }))
    const page = await answer.text()
    const digests = [...page.matchAll(/<style>([^<]*)<\/style>/g)].map(([, style = '']) =>
      createHash('sha256').update(style).digest('base64'),
    )
    const bounds = answer.headers.get('content-security-policy')

    expect(page).toMatch(/^<!doctype html>/)
    expect(page).toContain('<script type="module" src="/_/page.js"></script>')
    expect(page).not.toMatch(/ style="| on\w+="/)
    expect(digests).toHaveLength(many)
    for (const digest of digests) expect(bounds).toMatch(`'sha256-${digest}'`)
    expect(bounds).toMatch(/default-src 'none'; style-src( 'sha256-[^']+'){17}; script-src 'self'/)
    expect(bounds).toContain("frame-ancestors 'none'")
  })

  it('stands in the frames of whom its makers named', async () => {
    const framedBy = ['https://desk.example', 'http://localhost:3000']
    const { door } = open({ framedBy })
    const { headers } = await door(new Request(`${host}/`, { headers: person }))

    expect(headers.get('content-security-policy')).toMatch(
      /; frame-ancestors https:\/\/desk\.example http:\/\/localhost:3000$/,
    )
  })

  it('keeps what was asked for in the addresses on it', async () => {
    const { ask } = await withProblem()
    const [, page] = await ask('/?zone=Asia/Tokyo', { headers: person })

    expect(page).toContain('href="/?zone=Asia%2FTokyo&amp;as=text"')
  })

  it('needs the key of its makers as well', async () => {
    const { ask } = await withProblem()

    expect(await ask('/', { headers: { accept: 'text/html' } })).toHaveProperty('0', 401)
  })

  it('is refused as anything but text', async () => {
    const { ask } = await withProblem()

    expect(await ask('/?as=pdf', { headers: key })).toEqual([400, 'as has to be text'])
  })
})

describe('what the page asks for by itself', () => {
  it('is given to anybody, once and for good', async () => {
    const { door } = open()
    const answer = await door(new Request(`${host}/_/page.js`))

    expect([answer.status, await answer.text()]).toEqual([200, '1'])
    expect(Object.fromEntries(answer.headers)).toEqual({
      'cache-control': 'public, max-age=31536000, immutable',
      'content-type': 'text/javascript',
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
    })
  })

  it('is nothing else', async () => {
    const { ask } = open()

    expect(await ask('/_/other.js')).toEqual([404, 'There is nothing here.'])
    expect(await ask('/_/page.js', { method: 'POST' })).toEqual([404, 'There is nothing here.'])
  })
})

// docs/specs/008-tasks/tasks.md, "Onto the queue"
describe('what a person decides', () => {
  it('is done, written down, and told in the place where it was asked', async () => {
    const { decide, text, logged } = await withProblem()

    expect(await decide('/mona/harbour/1', { does: 'repair' })).toEqual({
      status: 200,
      says: 'It is on the queue, for the next agent that is free.',
      to: null,
    })
    expect(await text()).toContain('- mona/harbour/1, waiting:')
    expect(logged).toEqual([
      { level: 'info', what: 'a person decided: repair', project: 'mona/harbour' },
    ])

    expect(await decide('/mona/harbour/1', { does: 'undo' })).toHaveProperty(
      'says',
      'It waits for you again.',
    )
    expect(await text()).toContain('# mona/harbour is quiet again. Nothing needs you now.')
    expect(await decide('/mona/harbour/1', { does: 'only count' })).toHaveProperty(
      'says',
      'It is only counted from now on.',
    )
    expect(await text()).toContain('# All is well. Nothing needs you.')
  })

  it('leads back to the page as it was, for a browser without a script', async () => {
    const { decide } = await withProblem()
    const from = (referer: string) => ({ ...person, referer })
    const undo = { does: 'undo' }

    expect(
      await decide('/mona/harbour/1', { does: 'repair' }, from(`${host}/?zone=UTC`)),
    ).toMatchObject({
      status: 303,
      to: '/?zone=UTC',
    })
    expect(await decide('/mona/harbour/1', undo, person)).toMatchObject({ status: 303, to: '/' })
    expect(
      await decide('/mona/harbour/1', undo, from('https://elsewhere.example/?a=b')),
    ).toMatchObject({
      to: '/',
    })
    expect(await decide('/mona/harbour/1', undo, from('no address'))).toMatchObject({ to: '/' })
  })

  it('answers what an agent asked, until that has heard it', async () => {
    const { decide, act } = await withProblem()
    const question = { words: 'Wait, or not?', choices: ['Wait', 'Go'], pick: 0 }
    await decide('/mona/harbour/1', { does: 'repair' })
    act(1, { does: 'take', agent })
    act(1, { does: 'ask', agent, question })

    expect(await decide('/mona/harbour/1', { does: 'choose', choice: '1' })).toHaveProperty(
      'says',
      'The agent reads your choice at its next sign.',
    )
    expect(await decide('/mona/harbour/1', { does: 'choose', choice: '' })).toHaveProperty(
      'says',
      'The question is open again.',
    )
    expect(await decide('/mona/harbour/1', { does: 'choose', choice: '2' })).toMatchObject({
      status: 409,
      says: 'Nothing changed: that is not one of its choices.',
    })
  })

  it('changes nothing where that cannot be, and says why', async () => {
    const { decide, act, logged } = await withProblem()
    await decide('/mona/harbour/1', { does: 'repair' })
    act(1, { does: 'take', agent })

    expect(await decide('/mona/harbour/1', { does: 'only count' })).toMatchObject({
      status: 409,
      says: 'Nothing changed: an agent has it.',
    })
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'a person decided: only count',
      project: 'mona/harbour',
      why: 'an agent has it',
    })
    expect(await decide('/mona/harbour/9', { does: 'repair' })).toHaveProperty(
      'says',
      'Nothing changed: there is no problem 9.',
    )
  })

  it('is asked of a kind of repair only once that earned it', async () => {
    const { decide } = await withProblem()

    expect(await decide('/mona/harbour/trust', { does: 'yes', kind })).toMatchObject({
      status: 409,
      says: 'Nothing changed: five repairs of this kind in a row have to hold first.',
    })
    expect(await decide('/mona/harbour/trust', { does: 'no', kind })).toMatchObject({
      says: 'The next of its kind wait for you.',
    })
  })

  it('is that each problem goes to an agent by itself, until that is turned off', async () => {
    const { ask, decide, logged } = await withProblem()

    expect(await decide('/mona/harbour/autofix', { does: 'on' })).toMatchObject({
      status: 200,
      says: 'Each problem goes to an agent by itself from now on.',
    })
    expect(logged.at(-1)).toMatchObject({
      what: 'a person decided: autofix on',
      project: 'mona/harbour',
    })
    expect((await ask('/mona/harbour', { headers: mona }))[1]).toContain('- autofix: on. ')
    expect((await ask('/mona/harbour/1', { headers: mona }))[1]).toContain(
      'It went onto the queue by itself.',
    )
    expect(await decide('/mona/harbour/autofix', { does: 'off' })).toMatchObject({
      says: 'Each new problem waits for you again.',
    })
    expect((await ask('/mona/harbour', { headers: mona }))[1]).toContain('- autofix: off. ')
  })

  it.each([
    ['/mona/harbour/1', {}, 'does has to be repair, only count, close, undo or choose'],
    [
      '/mona/harbour/1',
      { does: 'yes' },
      'does has to be repair, only count, close, undo or choose',
    ],
    ['/mona/harbour/1', { does: 'choose' }, 'choice has to be there'],
    [
      '/mona/harbour/1',
      { does: 'choose', choice: 'x' },
      'choice has to be 0, 1 or 2, or nothing to take it back',
    ],
    [
      '/mona/harbour/1',
      { does: 'choose', choice: '3' },
      'choice has to be 0, 1 or 2, or nothing to take it back',
    ],
    ['/mona/harbour/1', { does: 'repair', by: 'me' }, 'it has an unknown field: by'],
    ['/mona/harbour/trust', { does: 'repair', kind }, 'does has to be yes, no or undo'],
    ['/mona/harbour/trust', { does: 'yes' }, 'kind has to be there'],
    ['/mona/harbour/autofix', { does: 'yes' }, 'does has to be on or off'],
  ] as [string, Record<string, string>, string][])(
    'is refused at %s when it says %j',
    async (path, form, says) => {
      const { decide } = await withProblem()

      expect(await decide(path, form)).toMatchObject({ status: 400, says })
    },
  )

  it('is for the makers alone, and never for a page of another site', async () => {
    const { decide, text } = await withProblem()
    const elsewhere = { ...key, origin: 'https://elsewhere.example' }

    expect(await decide('/mona/harbour/1', { does: 'repair' }, {})).toHaveProperty('status', 401)
    expect(await decide('/mona/harbour/1', { does: 'repair' }, elsewhere)).toHaveProperty(
      'status',
      403,
    )
    expect(await text()).toContain('# mona/harbour is quiet again. Nothing needs you now.')
  })

  it('is short, of a project that is there, and never only read', async () => {
    const { decide, ask } = await withProblem()

    expect(await decide('/mona/tram/1', { does: 'repair' })).toHaveProperty('status', 404)
    expect(await decide('/mona/harbour/1', { does: 'repair', by: 'x'.repeat(1024) })).toMatchObject(
      {
        status: 413,
        says: 'This takes at most 1 KB.',
      },
    )
    expect(await ask('/mona/harbour/trust')).toEqual([405, 'This takes what a person decides.'])
  })
})

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('a project at its address', () => {
  it('is a page for a person and a text for anybody else, for the makers alone', async () => {
    const { ask, door } = await withProblem()
    const page = await door(new Request(`${host}/mona/harbour`, { headers: person }))

    expect(await ask('/mona/harbour', { headers: key })).toEqual([
      200,
      expect.stringMatching(
        /^# mona\/harbour is quiet again\. 1 visit in 24 hours\.\n\n- project: mona\/harbour\n[^#]*\n\n## Can wait\n\nNobody works on it\.\n\n- mona\/harbour\/1: Can't load \[file\]\.\n/,
      ),
    ])
    expect(await page.text()).toMatch(/<h1><span class="its">mona\/<\/span>harbour<\/h1>/)
    expect(await ask('/mona/harbour')).toHaveProperty('0', 401)
    expect(await ask('/mona/tram', { headers: key })).toEqual([404, 'There is nothing here.'])
  })
})

// docs/specs/004-interface-design/parts.md, "Find"
describe('what is found', () => {
  it('is a page for a person and a text for anybody else, for the makers alone', async () => {
    const { ask, door } = await withProblem()
    const page = await door(new Request(`${host}/?find=load`, { headers: person }))

    expect(await ask('/?find=mona/harbour%20load', { headers: key })).toEqual([
      200,
      expect.stringMatching(
        /^# 1 project and 1 problem have "mona\/harbour load"\.\n\n- mona\/harbour: [^\n]*\n- mona\/harbour\/1: /,
      ),
    ])
    expect(await page.text()).toContain('<h1>1 problem has &quot;load&quot;.</h1>')
    expect(await ask('/?find=load')).toHaveProperty('0', 401)
    expect(await ask(`/?find=${'x'.repeat(201)}`, { headers: key })).toEqual([
      400,
      'find has to be at most 200 characters',
    ])
  })

  it('is every project without a word, and says which one does not answer', async () => {
    const opened = open({ broken: { find: () => Promise.reject(new Error('it is overloaded')) } })
    opened.enlist('tram')

    expect(await (await withProblem()).ask('/?find=', { headers: key })).toEqual([
      200,
      '# Find a project, a page or a problem.\n\n- mona/harbour: The last message came just now.\n',
    ])
    const [, text] = await opened.ask('/?find=load', { headers: key })
    expect(text).toContain('- mona/tram did not answer, so it may have more.')
  })
})

// docs/specs/004-interface-design/pages.md, "The page of a problem"
describe('a problem at its address', () => {
  it('is a page for a person and a text for anybody else, for the makers alone', async () => {
    const { ask, door } = await withProblem()
    const page = await door(new Request(`${host}/mona/harbour/1`, { headers: person }))

    expect(await ask('/mona/harbour/1', { headers: key })).toEqual([
      200,
      expect.stringMatching(
        /^# Can't load \[file\]\.\n\n- problem: mona\/harbour\/1, needs a person\n/,
      ),
    ])
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await page.text()).toContain('<article class="problem" data-state="new">')
    expect(await ask('/mona/harbour/1')).toHaveProperty('0', 401)
  })

  it.each(['/mona/harbour/2', '/mona/tram/1'])('is not there at %s', async (path) => {
    const { ask, projects } = await withProblem()

    expect(await ask(path, { headers: key })).toEqual([404, 'There is nothing here.'])
    expect(projects.size).toBe(1)
  })

  it('lets a problem that is only counted ask again, long after that was decided', async () => {
    const { ask, decide, text } = await withProblem()
    await decide('/mona/harbour/1', { does: 'only count' })
    expect(await text()).toContain('# All is well. Nothing needs you.')

    const [, page] = await ask('/mona/harbour/1', { headers: key })
    expect(page).toContain('- choices: repair | undo\n')
    expect(page).toContain('- 11:00: Somebody chose to only count it.\n')
    await decide('/mona/harbour/1', { does: 'undo' })
    expect(await text()).toContain('# mona/harbour is quiet again. Nothing needs you now.')
  })
})

const lookedAt = (since: string, last: string) =>
  `reflex-looked=${Date.parse(since)}.${Date.parse(last)}`

// docs/specs/004-interface-design/agent-native.md, 4: "People come and go, the work goes on"
describe('since this person last looked', () => {
  const cookie = lookedAt('2026-12-25T10:00:00Z', '2026-12-26T01:30:00Z')

  it('is what the first page tells, which remembers this look', async () => {
    const { door } = await withProblem()
    const answer = await door(new Request(`${host}/`, { headers: { ...person, cookie } }))
    const page = await answer.text()

    expect(page).toContain('Since 02:30')
    expect(answer.headers.get('set-cookie')).toBe(
      `${lookedAt('2026-12-26T01:30:00Z', '2026-12-26T10:00:00Z')}; Max-Age=34560000; Path=/; HttpOnly; SameSite=Lax; Secure`,
    )
  })

  it('is told the same in the text that they open from there', async () => {
    const { ask } = await withProblem()

    const [, text] = await ask('/?as=text', { headers: { ...person, cookie } })
    expect(text).toContain('Since 02:30.')
  })

  it('is left alone by whatever is no look at the first page', async () => {
    const { door } = await withProblem()
    const cookieOf = async (path: string, headers: Record<string, string>) =>
      (await door(new Request(host + path, { headers: { ...headers, cookie } }))).headers.get(
        'set-cookie',
      )

    expect(await cookieOf('/', { ...person, 'reflex-peeks': 'yes' })).toBeNull()
    expect(await cookieOf('/', key)).toBeNull()
    expect(await cookieOf('/?as=text', person)).toBeNull()
    expect(await cookieOf('/mona/harbour/1', person)).toBeNull()
    expect(await cookieOf('/?find=disk', person)).toBeNull()
    expect(await cookieOf('/', { ...person, 'sec-fetch-dest': 'iframe' })).toBeNull()
    expect(await cookieOf('/', { ...person, 'sec-fetch-dest': 'document' })).not.toBeNull()
  })

  it('can be set to any moment, and back to that look', async () => {
    const { ask } = await withProblem()
    const headers = { ...person, cookie }
    const [, chosen] = await ask('/?since=2026-12-26T09:00Z&zone=UTC', { headers })
    const [, usual] = await ask('/', { headers })

    expect(chosen).toContain('Since 09:00')
    expect(chosen).toContain('<a class="bar" href="/?zone=UTC">Since you last looked</a>')
    expect(usual).not.toContain('Since you last looked')
  })

  it('is remembered without a certificate at home alone', async () => {
    const { door } = open({ atHome: true })
    const answer = await door(new Request('http://localhost:8787/', { headers: person }))

    expect(answer.headers.get('set-cookie')).toMatch(/SameSite=Lax$/)
  })
})

// docs/specs/004-interface-design/parts.md, "A fact"
describe('a fact at its address', () => {
  it('is a page for a person and a text for anybody else, for the makers alone', async () => {
    const { ask, door } = await withProblem()
    const [status, text] = await ask('/mona/harbour/1/errors', { headers: key })
    const page = await door(new Request(`${host}/mona/harbour/1/errors`, { headers: person }))

    expect([status, text]).toEqual([
      200,
      expect.stringMatching(/^# 1 error\n\n- fact: mona\/harbour\/1\/errors\n/),
    ])
    expect(await page.text()).toContain('<h1 class="said-large"><b>1</b> error</h1>')
    expect(page.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(await ask('/mona/harbour/1/errors')).toHaveProperty('0', 401)
    expect(await ask('/mona/harbour/1/errors?as=pdf', { headers: key })).toHaveProperty('0', 400)
  })

  it('tells the time as the first page does', async () => {
    const { ask, decide, wonder } = await withProblem()
    await decide('/mona/harbour/1/errors', { does: 'why' })
    wonder({ does: 'take', agent })
    wonder({ does: 'answer', agent, words: 'It was moved.' })

    const [, text] = await ask('/mona/harbour/1/errors?zone=Asia/Tokyo', { headers: key })
    expect(text).toContain('- said: "It was moved." by mender-1, 19:00\n')
  })

  it('is asked of its project in the words that its makers wrote', async () => {
    const asked: FactAt[] = []
    const fact = async (at: FactAt) => {
      asked.push(at)
      return null
    }
    const { ask, put } = open({ broken: { fact } })
    await put(vocabulary)

    await ask('/mona/harbour/2026-11/happened/sign%20in/ask%2Fagain', { headers: key })
    expect(asked).toEqual([
      { month: 2026 * 12 + 10, name: 'happened', event: ['sign in', 'ask/again'] },
    ])
  })

  it('is only ever read or decided on', async () => {
    const { ask } = await withProblem()
    const said = [405, 'This takes what a person decides.']

    expect(await ask('/mona/harbour/1/errors', { method: 'PUT', headers: key })).toEqual(said)
  })

  it.each([
    '/mona/harbour/01',
    '/1/mona/harbour/1/errors',
    '/mona/harbour/2/errors',
    '/mona/harbour/1/used',
    '/mona/harbour/2027-01/used',
    '/mona/tram/1/errors',
  ])('is not there at %s', async (path) => {
    const { ask, projects } = await withProblem()

    expect(await ask(path, { headers: key })).toEqual([404, 'There is nothing here.'])
    expect(projects.size).toBe(1)
  })

  it('can be asked after, until somebody takes that back', async () => {
    const { decide, text, logged } = await withProblem()

    expect(await decide('/mona/harbour/1/errors', { does: 'why' })).toMatchObject({
      status: 200,
      says: 'It is on the queue, for the next agent that is free.',
    })
    expect(await text()).toContain('- mona/harbour/1/errors, waiting: Why 1 error?')
    expect(logged).toEqual([
      { level: 'info', what: 'a person decided: why', project: 'mona/harbour' },
    ])

    expect(await decide('/mona/harbour/1/errors', { does: 'undo' })).toMatchObject({
      status: 200,
      says: 'Nobody looks for it any more.',
    })
    expect(await text()).not.toContain('Why 1 error?')
    expect(await decide('/mona/harbour/1/errors', { does: 'undo' })).toMatchObject({
      status: 409,
      says: 'Nothing changed: nobody asked why.',
    })
  })

  it('takes the choice that its agent asks for', async () => {
    const { ask, decide, wonder } = await withProblem()
    await decide('/mona/harbour/1/errors', { does: 'why' })
    wonder({ does: 'take', agent })
    const question = { words: 'Since when?', choices: ['Today', 'Ever'], pick: 0 }
    wonder({ does: 'ask', agent, question })

    expect(await decide('/mona/harbour/1/errors', { does: 'choose', choice: '1' })).toMatchObject({
      status: 200,
      says: 'The agent reads your choice at its next sign.',
    })
    const [, text] = await ask('/mona/harbour/1/errors', { headers: key })
    expect(text).toContain('Somebody chose "Ever".')
    expect(text).toContain('- choices: undo')
  })

  it('takes no other decision than those', async () => {
    const { decide } = await withProblem()

    expect(await decide('/mona/harbour/1/errors', { does: 'repair' })).toMatchObject({
      status: 400,
      says: 'does has to be why, leave, undo or choose',
    })
  })

  it('leads a person without a script back to where they asked', async () => {
    const { decide } = await withProblem()
    const from = (referer: string) =>
      decide('/mona/harbour/1/errors', { does: 'why' }, { ...person, referer })

    expect(await from(`${host}/mona/harbour/1/errors?zone=UTC`)).toMatchObject({
      status: 303,
      to: '/mona/harbour/1/errors?zone=UTC',
    })
    expect(await from(`${host}//elsewhere.example`)).toHaveProperty('to', '/')
    expect(await from('https://elsewhere.example/mona/harbour/1/errors')).toHaveProperty('to', '/')
  })
})
