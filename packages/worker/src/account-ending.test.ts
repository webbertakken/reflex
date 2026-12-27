import { describe, expect, it } from 'vitest'
import { mona, open, visit, vocabulary } from './try-door.ts'
import { host, signedIn } from './try-sign-in.ts'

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
      { does: 'key', of: 'makers', after: '0' },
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

  it('lists a project no more, but for the way back', async () => {
    const { does } = await signedIn()
    await does({ does: 'end', what: 'mona/harbour' })

    const { page } = await does({ does: 'end', what: 'mona/tram' })

    expect(page).toContain('<h1>No project in mona yet.</h1>')
  })

  it('gives its name to nobody before it is gone', async () => {
    const { does, ask } = await signedIn()
    await does({ does: 'end', what: 'mona' })

    const init = { method: 'PUT', headers: { authorization: 'Bearer a key' } }
    expect(await ask('/mona', init)).toEqual([
      409,
      'Nothing changed: somebody has the name mona already.',
    ])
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

  it('is nothing before its makers handed over a vocabulary', async () => {
    const { ask, enlist } = open()
    enlist('tram')

    expect(await ask('/mona/tram/kept.json', { headers: mona })).toHaveProperty('0', 404)
  })

  it('is no file at home, where the database is one', async () => {
    const reflex = open({ atHome: true })
    await reflex.put(vocabulary, {})

    expect(await reflex.ask('/harbour/kept.json')).toHaveProperty('0', 404)
  })
})
