import { describe, expect, it } from 'vitest'
import { mona, open, vocabulary } from './try-door.ts'

/** What the server of mona's harbour shows. */
const site = { authorization: "Bearer mona's site" }

const bytes = new Uint8Array([0xff, 0xd8, 0xff, 1])
const data = `data:image/jpeg;base64,${bytes.toBase64()}`

/** What a reporter wrote, which may stand in no log. */
const theirs = 'The timetable jumps back to today'

const report = {
  id: '0f8b2c1e-6a57-4a0e-9d0b-3b5f7a1c9e42',
  kind: 'bug',
  title: theirs,
  reporter: { id: 'u_81f2', name: 'Ada', kind: 'account' },
}
const tell = 'It now stays on the day you chose.'

const start = async () => {
  const reflex = open()
  await reflex.put(vocabulary)

  const within = (method: string, path: string, body?: unknown, headers: HeadersInit = site) =>
    reflex.ask(`/mona/harbour/${path}`, {
      method,
      headers,
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
  const act = (does: object) =>
    within('POST', 'queue/reports/1', { agent: 'mender-1', ...does }, mona)
  /** Has the makers see to the first report, and an agent end it in a version that is out. */
  const end = async (more: object = {}) => {
    await reflex.post({ place: 'browser', version: '1.4.3', by: 'person', runs: 1 })
    await within('POST', 'reports/1', 'does=repair', mona)
    await act({ does: 'take' })
    return act({ does: 'done', version: '1.4.3', tell, ...more })
  }
  return { ...reflex, within, act, end }
}

// docs/specs/016-reports/reports.md, "How it comes in"
describe('the door for reports', () => {
  it('takes one from the server of a project, once', async () => {
    const { within, logged } = await start()

    expect(await within('POST', 'reports', report)).toEqual([201, '{"number":1}'])
    expect(await within('POST', 'reports', report)).toEqual([200, '{"number":1}'])
    expect(logged.filter(({ what }) => what === 'a report came')).toHaveLength(1)
    expect(JSON.stringify(logged)).not.toContain(theirs)
  })

  it('takes none without a key of the account', async () => {
    const { within, openAccount } = await start()
    openAccount('ben')

    expect(await within('POST', 'reports', report, {})).toEqual([
      401,
      'This takes the key of its makers.',
    ])
    expect(await within('POST', 'reports', report, { authorization: "Bearer ben's site" })).toEqual(
      [404, 'There is no such project here.'],
    )
    for (const method of ['GET', 'DELETE'])
      expect(
        await within(method, 'reports?of=u_81f2', undefined, {
          authorization: "Bearer ben's site",
        }),
      ).toEqual([404, 'There is no such project here.'])
  })

  it('refuses one that is wrong or too large, and says why', async () => {
    const { within, logged } = await start()

    expect(await within('POST', 'reports', { ...report, kind: theirs })).toEqual([
      400,
      'kind has to be bug or idea',
    ])
    expect(await within('POST', 'reports', 'a'.repeat(2048 * 1024 + 1))).toEqual([
      413,
      'This takes at most 2048 KB.',
    ])
    expect(JSON.stringify(logged)).not.toContain(theirs)
  })

  it('tells the project when one reporter, or all of them, sent too much', async () => {
    const reflex = await start()
    const guest = { ...report.reporter, kind: 'guest' }
    const send = (nth: number) =>
      reflex.door(
        new Request('https://reflex.example/mona/harbour/reports', {
          method: 'POST',
          headers: site,
          body: JSON.stringify({ ...report, id: `report-${nth}`, reporter: guest }),
        }),
      )
    for (let nth = 0; nth < 20; nth++) await send(nth)
    const last = await send(20)

    expect([last.status, last.headers.get('retry-after'), await last.text()]).toEqual([
      429,
      `${14 * 3600}`,
      'This reporter sent as many as one may today.',
    ])

    const full = open({ broken: { takeReport: async () => ({ tooMany: 'this month' }) } })
    await full.put(vocabulary)
    const [status] = await full.ask('/mona/harbour/reports', {
      method: 'POST',
      headers: site,
      body: '{}',
    })
    expect(status).toBe(429)
  })
})

// "What the project asks"
describe('what a project asks of its reports', () => {
  it('is all of one reporter, and nothing of more than one', async () => {
    const { within } = await start()
    await within('POST', 'reports', report)

    const [status, words] = await within('GET', 'reports?of=u_81f2')
    expect(status).toBe(200)
    expect(JSON.parse(words)).toMatchObject({
      points: { all: 0, bug: 0, idea: 0 },
      reports: [{ number: 1, title: theirs, stands: 'received' }],
    })
    expect(JSON.parse((await within('GET', 'reports?of=somebody'))[1])).toMatchObject({
      reports: [],
    })
    expect((await within('GET', 'reports'))[0]).toBe(400)
    expect((await within('PUT', 'reports'))[0]).toBe(405)
  })

  it('is no report itself, for that has words for its makers', async () => {
    const { within } = await start()
    await within('POST', 'reports', report)

    expect((await within('GET', 'reports/1'))[0]).toBe(401)
    expect((await within('POST', 'reports/1', 'does=repair'))[0]).toBe(401)
    expect((await within('POST', 'queue/reports/1', { does: 'take', agent: 'a' }))[0]).toBe(401)
    expect((await within('GET', 'queue'))[0]).toBe(401)
  })

  it('is how many were answered since', async () => {
    const { within, end } = await start()
    await within('POST', 'reports', report)
    await end()

    const since = (moment: string) => within('GET', `reports/news?of=u_81f2&since=${moment}`)
    expect(await since('2026-12-26T09:00:00Z')).toEqual([200, '{"news":1}'])
    expect(await since('2026-12-26T10:00:00Z')).toEqual([200, '{"news":0}'])
    expect((await since('yesterday'))[0]).toBe(400)
    expect((await within('GET', 'reports/news'))[0]).toBe(400)
    expect((await within('POST', 'reports/news'))[0]).toBe(405)
    expect((await within('GET', 'reports/older'))[0]).toBe(404)
  })

  it('is their picture, which does nothing wherever it is opened', async () => {
    const { door, within, end } = await start()
    const picture = { data, source: 'captured' }
    await within('POST', 'reports', { ...report, picture })
    await end({ picture: data })

    const answer = await door(
      new Request('https://reflex.example/mona/harbour/reports/1/picture?of=u_81f2', {
        headers: site,
      }),
    )
    expect(Object.fromEntries(answer.headers)).toMatchObject({
      'content-type': 'image/jpeg',
      'content-security-policy': "default-src 'none'; sandbox",
      'x-content-type-options': 'nosniff',
    })
    expect(await answer.bytes()).toEqual(bytes)

    const status = async (path: string, headers?: HeadersInit) =>
      (await within('GET', path, undefined, headers))[0]
    expect(await status('reports/1/answers/1/picture?of=u_81f2')).toBe(200)
    expect(await status('reports/1/answers/2/picture?of=u_81f2')).toBe(404)
    expect(await status('reports/1/picture?of=somebody')).toBe(404)
    expect(await status('reports/1/picture')).toBe(400)
    expect(await status('reports/1/picture', mona)).toBe(200)
  })

  it('takes the stars of its reporter', async () => {
    const { within, end } = await start()
    await within('POST', 'reports', report)
    const star = (told: object) => within('POST', 'reports/1/stars', { of: 'u_81f2', ...told })

    expect(await star({ given: 5 })).toEqual([409, 'Nothing changed: there is no answer yet.'])
    await end()
    expect(await star({ given: 2, words: 'It still jumps.' })).toEqual([204, ''])
    expect(await star({ of: 'somebody', given: 5 })).toEqual([404, 'There is nothing here.'])
    expect((await star({ given: 5, words: 'a'.repeat(16 * 1024) }))[0]).toBe(413)
    expect((await within('GET', 'reports/1/stars'))[0]).toBe(405)
    expect(JSON.parse((await within('GET', 'reports?of=u_81f2'))[1])).toMatchObject({
      reports: [{ stands: 'back', answers: [{ by: 'mona/harbour', words: tell }] }],
    })
  })

  it('takes away all of one reporter', async () => {
    const { within } = await start()
    await within('POST', 'reports', report)

    expect(await within('DELETE', 'reports?of=u_81f2')).toEqual([204, ''])
    expect(JSON.parse((await within('GET', 'reports?of=u_81f2'))[1])).toMatchObject({ reports: [] })
  })

  it('is nothing of a project that never published a vocabulary', async () => {
    const { ask, enlist } = open()
    enlist('harbour')
    const none = [404, 'There is no such project here.']
    const at = (path: string, method = 'GET', body?: string) =>
      ask(`/mona/harbour/${path}`, { method, headers: site, ...(body && { body }) })

    expect(await at('reports', 'POST', '{}')).toEqual(none)
    expect(await at('reports?of=a')).toEqual(none)
    expect(await at('reports?of=a', 'DELETE')).toEqual(none)
    expect(await at('reports/news?of=a&since=2026-12-26')).toEqual(none)
    expect((await ask('/mona/tram/reports/news', { headers: site }))[0]).toBe(404)
    expect((await ask('/mona/harbour/reports', { headers: mona }))[0]).toBe(404)
  })
})

// "Whose turn it is"
describe('a report for an agent', () => {
  it('is on the queue once a person says so, and is ended with words', async () => {
    const { within, act, end, logged } = await start()
    await within('POST', 'reports', report)
    expect(await within('POST', 'reports/1', 'does=leave', mona)).toEqual([
      200,
      'It is left as it is. Its reporter still reads that it was received.',
    ])
    expect((await within('POST', 'reports/1', 'does=close', mona))[0]).toBe(400)

    expect(await end()).toEqual([
      200,
      'The reporter of mona/harbour/reports/1 reads your words now, for 1.4.3 is out.',
    ])
    expect((await act({ does: 'done', version: '1.4.3', tell, picture: 'none' }))[0]).toBe(400)
    const [status, text] = await within('GET', 'reports/1', undefined, mona)
    expect(status).toBe(200)
    expect(text).toContain(theirs)
    expect((await within('GET', 'reports/2', undefined, mona))[0]).toBe(404)
    expect((await within('GET', 'reports/1', undefined, {}))[0]).toBe(401)
    expect(JSON.stringify(logged)).not.toContain(theirs)
    expect(JSON.stringify(logged)).not.toContain(tell)
  })

  it('is answered by a person as well, in as many words as fit', async () => {
    const { within, post, logged } = await start()
    await post({ place: 'browser', version: '1.4.3', by: 'person', runs: 1 })
    await within('POST', 'reports', report)
    const answer = (told: Record<string, string>) =>
      within('POST', 'reports/1', `${new URLSearchParams(told)}`, mona)

    const words = `${'é'.repeat(1990)}\r\nAda`
    expect(await answer({ does: 'answer', words, version: ' 1.4.3 ', points: '2' })).toEqual([
      200,
      'Its reporter reads that once this version came out.',
    ])
    expect(
      await answer({ does: 'decline', words: 'It is meant so.', version: '', points: '1' }),
    ).toEqual([200, 'Its reporter can read that.'])
    const [, seen] = await within('GET', 'reports?of=u_81f2')
    expect(JSON.parse(seen)).toMatchObject({
      reports: [{ stands: 'declined', answers: [{ words: words.replace('\r', '') }, {}] }],
    })
    expect(
      (await answer({ does: 'answer', words: 'Now.', version: '1.4.3', points: '4' }))[0],
    ).toBe(400)
    expect((await answer({ does: 'decline', words: ' ' }))[0]).toBe(409)
    expect(JSON.stringify(logged)).not.toContain('é')
  })

  it('goes with another as a person or its agent says', async () => {
    const { within, act } = await start()
    await within('POST', 'reports', report)
    await within('POST', 'reports', { ...report, id: 'the-second-one' })
    await within('POST', 'reports', { ...report, id: 'the-third-one' })
    const joins = (number: number, form: string) =>
      within('POST', `reports/${number}`, `does=join&${form}`, mona)

    expect(await joins(3, 'to=reports/2&new=on')).toEqual([
      200,
      'It goes with that now. Whoever ends that answers its reporter too.',
    ])
    expect((await joins(3, 'to=soon'))[0]).toBe(400)
    expect((await joins(3, 'to=reports/9'))[0]).toBe(409)

    await within('POST', 'reports/1', 'does=repair', mona)
    await act({ does: 'take' })
    expect(await act({ does: 'join', to: 'reports/3' })).toEqual([
      200,
      'mona/harbour/reports/1 goes with report 2 now. Whoever ends that answers its reporter too.',
    ])
  })

  it('is a page for a person, with its picture, and stands in the list of all', async () => {
    const { within } = await start()
    await within('POST', 'reports', { ...report, picture: { data, source: 'captured' } })
    await within('POST', 'reports', { ...report, id: 'the-second-one', title: 'A dark theme' })
    const page = { ...mona, accept: 'text/html' }

    const [status, html] = await within('GET', 'reports/1', undefined, page)
    expect(status).toBe(200)
    expect(html).toContain('<img src="/mona/harbour/reports/1/picture"')

    expect((await within('GET', 'reports', undefined, page))[1]).toContain('<q>A dark theme</q>')
    const [, text] = await within('GET', 'reports?find=dark', undefined, mona)
    expect(text).toContain('# 1 report with these words.')
    const [found, older] = await within('GET', 'reports?before=2', undefined, mona)
    expect(found).toBe(200)
    expect(older).toContain('mona/harbour/reports/1:')
    expect(older).not.toContain('dark')
    expect((await within('GET', 'reports'))[0]).toBe(400)
    expect((await within('GET', 'reports', undefined, {}))[0]).toBe(401)
  })

  it('may ask a person something', async () => {
    const { within, act } = await start()
    await within('POST', 'reports', report)
    await within('POST', 'reports/1', 'does=repair', mona)
    await act({ does: 'take' })
    await act({ does: 'ask', words: 'Which day?', choices: ['Today', 'Theirs'], pick: 0 })

    expect((await within('POST', 'reports/1', 'does=choose&choice=1', mona))[0]).toBe(200)
    expect((await act({ does: 'alive' }))[1]).toContain('Somebody chose "Theirs".')
  })

  it('alone has somebody to show a picture', async () => {
    const { within } = await start()
    const act = { does: 'done', agent: 'mender-1', version: '1.4.3', picture: data }
    expect(await within('POST', 'queue/1', act, mona)).toEqual([
      409,
      'Nothing changed: nobody reported it, so there is nobody to show a picture.',
    ])
  })
})
