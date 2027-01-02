import { describe, expect, it } from 'vitest'
import { mona, now, open, visit, vocabulary } from './try-door.ts'

const asPage = { ...mona, accept: 'text/html' }
const form = { ...mona, 'content-type': 'application/x-www-form-urlencoded' }

/** A project with problem 51 as its number 1, and who asks something within it. */
const start = async (setting?: Parameters<typeof open>[0]) => {
  const its = open(setting)
  await its.put(vocabulary)
  await its.post({ ...visit, errors: [{ step: 'pull' }] })
  const within = (method: string, path: string, body?: unknown, headers: HeadersInit = mona) =>
    its.ask(`/mona/harbour/${path}`, {
      method,
      headers,
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
  let ids = 0
  const write = (told: object, project = 'harbour') =>
    its.ask(`/mona/${project}/notes`, {
      method: 'POST',
      headers: mona,
      body: JSON.stringify({ id: `note-of-ada-${(ids += 1)}`, ...told }),
    })
  return { ...its, within, write }
}

// docs/specs/017-daybook/daybook.md
describe('a note at the door', () => {
  it('is kept, and is there as a text and on its day', async () => {
    const { write, within, logged, ask } = await start()
    const told = { says: 'The tram kept the day.', title: 'The day', kind: 'lesson', about: ['1'] }
    expect(await write(told)).toEqual([201, 'Kept as mona/harbour/notes/1.'])
    expect(logged.at(-1)).toMatchObject({ what: 'a note came', project: 'mona/harbour' })
    const same = JSON.stringify({ id: 'the-same-one', says: 'Once.' })
    await within('POST', 'notes', same)
    expect(await within('POST', 'notes', same)).toEqual([200, 'Kept as mona/harbour/notes/2.'])
    expect(JSON.stringify(logged)).not.toContain('tram')

    const [, text] = await within('GET', 'notes/1')
    expect(text).toContain('### The day\n')
    expect(text).toContain('- about mona/harbour/1\n')
    expect((await within('GET', '1'))[1]).toContain('## In the daybook')
    const [, problem] = await within('GET', '1', undefined, asPage)
    expect(problem).toContain('What was written about it')
    expect((await ask('/mona/harbour', { headers: asPage }))[1]).toContain('id="to-daybook"')
    expect((await ask('/mona/harbour', { headers: mona }))[1]).toContain(
      'reflex show mona/harbour/days',
    )
    for (const book of ['/mona/harbour/days', '/mona/harbour/days/2026-12-26', '/_/days'])
      expect((await ask(book, { headers: mona }))[1]).toContain('The tram kept the day.')
  })

  it('that names nothing hears of what was broken then', async () => {
    const { write, within } = await start()
    await within('POST', '1', 'does=repair')
    const [, said] = await write({ says: 'So.' })
    expect(said).toBe(
      'Kept as mona/harbour/notes/1. When it is about one of these, say so: reflex note mona/harbour/notes/1 --about 1\n- 1: Something went wrong in the step "pull".',
    )
    expect(await within('POST', 'notes/1', { about: ['1'] })).toEqual([
      200,
      'It stands beside that now.',
    ])
    expect((await within('GET', '1'))[1]).toContain('~~~~text of whoever worked there\nSo.\n~~~~')
  })

  it('is refused when it is wrong, too long, or of a project that is not there', async () => {
    const { write, within, logged, ask } = await start()
    expect(await write({ says: 'So.', about: ['9'] })).toEqual([400, 'there is no 9'])
    expect(logged.at(-1)).toMatchObject({ level: 'warn', why: 'there is no 9' })
    expect((await write({ says: 'So.' }, 'harbor'))[0]).toBe(404)
    const about = { method: 'POST', headers: mona, body: '{"about":["1"]}' }
    expect((await ask('/mona/harbor/notes/1', about))[0]).toBe(404)
    expect((await write({ says: 'x'.repeat(70_000) }))[0]).toBe(413)
    expect((await within('POST', 'notes/1', 'x'.repeat(70_000)))[0]).toBe(413)
    expect((await within('POST', 'notes/1', { about: ['1'] }))[0]).toBe(409)
    expect((await within('GET', 'notes/1'))[0]).toBe(404)
    expect((await within('GET', 'notes'))[0]).toBe(405)
    expect((await within('PUT', 'notes/1', ''))[0]).toBe(405)
  })

  it('stands beside a number, a measurement and a report as well', async () => {
    const { write, within, post } = await start()
    await post({ ...visit, events: [['page', 'open']] })
    const report = {
      id: 'report-of-ada',
      kind: 'bug',
      title: 'It jumps',
      reporter: { id: 'u', name: 'Ada', kind: 'guest' },
    }
    await within('POST', 'reports', report)
    const round = {
      commit: 'a'.repeat(40),
      committed: '2026-12-25T10:00:00Z',
      at: '2026-12-25T11:00:00Z',
      pushed: true,
      measurements: [{ group: 'Maps', name: 'Opening', is: 5, unit: 'ms' }],
    }
    expect((await within('POST', 'rounds', round))[0]).toBe(200)

    for (const about of ['happened/page/open', 'reports/1', 'measured/maps-opening']) {
      expect((await within('GET', about))[1]).not.toContain('In the daybook')
      expect((await write({ says: 'The tram did it.', about: [about] }))[0]).toBe(201)
      expect((await within('GET', about))[1]).toContain('The tram did it.')
      const [, html] = await within('GET', about, undefined, asPage)
      expect(html).toContain('<h2 id="notes">What was written about it</h2>')
    }
  })

  it('needs the key of the makers', async () => {
    const { within } = await start()
    const site = { authorization: "Bearer mona's site" }
    const note = { id: 'note-of-ada', says: 'So.' }
    for (const headers of [{}, site]) {
      expect((await within('POST', 'notes', note, headers))[0]).toBe(401)
      expect((await within('GET', 'days', undefined, headers))[0]).toBe(401)
    }
  })

  it('finds no room once the month is full', async () => {
    const { accounts, write } = await start()
    accounts.allow('mona', { messages: 1 })
    expect((await write({ says: 'So.' }))[0]).toBe(201)
    expect((await write({ says: 'And so.' }))[0]).toBe(429)
  })

  it('can be taken back at once', async () => {
    const { write, within } = await start()
    await write({ says: 'So.' })
    expect(await within('DELETE', 'notes/1')).toEqual([200, 'It is taken back.'])
    expect((await within('GET', 'notes/1'))[0]).toBe(404)
  })
})

describe('a project that only has notes', () => {
  it('waits for its first message, and leads to its daybook', async () => {
    const { ask, put } = open()
    await put({ users: 'visits' })
    const at = '/mona/harbour'
    expect((await ask(at, { headers: asPage }))[1]).not.toContain('id="to-daybook"')
    expect((await ask(at, { headers: mona }))[1]).not.toContain('- daybook')
    const body = JSON.stringify({ id: 'note-of-ada', says: 'So.' })
    await ask(`${at}/notes`, { method: 'POST', headers: mona, body })
    expect((await ask(at, { headers: asPage }))[1]).toContain('id="to-daybook"')
    expect((await ask(at, { headers: mona }))[1]).toContain(
      '- daybook: reflex show mona/harbour/days',
    )
  })

  it('stands among no others that tell how they are, until it can tell that', async () => {
    const { ask, put, post } = open()
    await put(vocabulary)
    await post(visit)
    await put({ users: 'visits' }, mona, 'ferry')
    const seen = async (path: string) => (await ask(path, { headers: mona }))[1]
    expect(await seen('/')).toContain('mona/ferry')

    const body = JSON.stringify({ id: 'note-of-ada', says: 'So.' })
    await ask('/mona/ferry/notes', { method: 'POST', headers: mona, body })
    expect(await seen('/')).not.toContain('mona/ferry')
    expect(await seen('/')).toContain('- daybook: /_/days')
    expect(await seen('/_/happened')).not.toContain('mona/ferry')
    expect(await seen('/_/days')).toContain('## mona/ferry, 1 note')

    await put(vocabulary, mona, 'ferry')
    expect(await seen('/')).toContain('mona/ferry')
  })
})

describe('a note of a person', () => {
  it('is written on the page of the running day, once however often it is sent', async () => {
    const { door, within } = await start()
    expect((await within('GET', 'days', undefined, asPage))[1]).toContain('Write a note')
    const send = (path: string, body: string) =>
      door(
        new Request(`https://reflex.example/mona/harbour/${path}`, {
          method: 'POST',
          headers: form,
          body,
        }),
      )
    const sent = await send('notes', 'says=Call+the+pier.&kind=idea')
    expect(sent.status).toBe(303)
    const to = '/mona/harbour/days/2026-12-26?note=mona%2Fharbour%2F1'
    expect(sent.headers.get('location')).toBe(to)
    expect((await send('notes', 'says=Call+the+pier.&kind=idea')).headers.get('location')).toBe(to)
    expect((await send('notes', 'kind=')).status).toBe(400)

    const [, html] = await within('GET', to.replace('/mona/harbour/', ''), undefined, asPage)
    expect(html).toContain('Idea, 11:00, by a person')
    expect(html).toContain('Take it back')
    expect((await send('notes/1', 'does=undo')).status).toBe(303)
    expect((await within('GET', 'notes/1'))[0]).toBe(404)
  })
})

describe('the daybook', () => {
  it('has each day, in two ways, for a person', async () => {
    const { write, within, ask, door } = await start()
    await write({
      says: 'Ask `the pier`, and https://pier.example/a.',
      kind: 'lesson',
      about: ['1', '1.4.3'],
    })
    await write({ says: 'So.' })

    const [, read] = await within('GET', 'days/2026-12-26?note=mona/harbour/1', undefined, asPage)
    expect(read).toContain('<code>the pier</code>')
    expect(read).toContain('<a href="https://pier.example/a" rel="noreferrer nofollow">')
    expect(read).toContain('id="to-prev"')
    const [, kept] = await ask('/_/days/2026-12-26?view=kept', { headers: asPage })
    expect(kept).toContain('<h2>Learned</h2>')
    const [, first] = await ask('/', { headers: asPage })
    expect(first).toContain('id="to-daybook" href="/mona/harbour/days"')

    const one = await door(
      new Request('https://reflex.example/mona/harbour/notes/1', { headers: asPage }),
    )
    expect(one.headers.get('location')).toBe(
      '/mona/harbour/days/2026-12-26?note=mona%2Fharbour%2F1',
    )
  })

  it('opens at the last day on which anybody wrote, or today', async () => {
    const { write, within } = await start()
    expect((await within('GET', 'days'))[1]).toContain('# Nothing was written today.')
    await write({ says: 'So.', at: '2026-12-20T08:00:00Z' })
    expect((await within('GET', 'days'))[1]).toContain('# One note was written on 20 December.')
  })

  it('asks when somebody wrote last only where nobody did for a fortnight', async () => {
    let asked = 0
    const written = Date.parse('2026-11-01T08:00:00Z')
    const lastNote = async () => ((asked += 1), written)
    const { write, within } = await start({ broken: { lastNote } })

    await write({ says: 'So.', at: new Date(written).toISOString() })
    expect((await within('GET', 'days'))[1]).toContain('# One note was written on 1 November.')
    expect(asked).toBe(1)
    await write({ says: 'So.', at: '2026-12-20T08:00:00Z' })
    expect((await within('GET', 'days'))[1]).toContain('# One note was written on 20 December.')
    await write({ says: 'So.' })
    expect((await within('GET', 'days'))[1]).toContain('# One note was written today.')
    expect(asked).toBe(1)
  })

  it('lists every note of one kind', async () => {
    const { write, within, ask } = await start()
    await write({ says: 'Ask first.', kind: 'lesson' })
    expect((await within('GET', 'days/lessons'))[1]).toContain('# 1 lesson.')
    expect((await ask('/_/days/ideas', { headers: mona }))[1]).toContain(
      '# No idea was written yet.',
    )
    expect((await within('GET', `days/lessons?before=${now}`))[1]).toContain('# No lesson')
    expect((await within('GET', 'days/lessons', undefined, asPage))[1]).toContain('Ask first.')
  })

  it('finds a note by its words', async () => {
    const { write, ask } = await start()
    await write({ says: 'The timetable forgot its day.', kind: 'lesson' })
    const [, text] = await ask('/?find=timetable', { headers: mona })
    expect(text).toContain('# 1 note has "timetable".')
    expect(text).toContain('mona/harbour/days/2026-12-26?note=mona%2Fharbour%2F1')
    expect((await ask('/?find=timetable', { headers: asPage }))[1]).toContain('In the daybook')
  })

  it.each(['days/2099-01-01', 'days/lately', 'days/2026-12-26/more'])(
    'has nothing at %s',
    async (path) => {
      const { within } = await start()
      expect((await within('GET', path))[0]).toBe(404)
    },
  )

  it('is there when a project does not answer, and not of one that is not there', async () => {
    const { ask } = open({ broken: { dayOfNotes: () => Promise.reject(new Error('asleep')) } })
    await ask('/mona/harbour', { method: 'PUT', headers: mona, body: JSON.stringify(vocabulary) })
    expect((await ask('/_/days', { headers: mona }))[1]).toContain('mona/harbour did not answer.')
    expect((await ask('/_/days', { headers: asPage }))[1]).toContain('did not answer.')
    expect((await ask('/mona/ferry/days', { headers: mona }))[0]).toBe(404)
    expect((await ask('/mona/ferry/days/lessons', { headers: mona }))[0]).toBe(404)
  })
})
