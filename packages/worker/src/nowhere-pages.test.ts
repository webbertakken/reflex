import { describe, expect, it } from 'vitest'
import { AnswerPage } from './answer-page.ts'
import { beingRenewed, say } from './say.ts'
import { mona, now, open } from './try-door.ts'
import { accept, host, signedIn, withMona } from './try-sign-in.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  account: '/a',
  lines: '/l',
  wayIn: '/w',
}
const headingIn = (page: string) =>
  /<h1>(.*?)<\/h1>/s
    .exec(page)?.[1]
    ?.replaceAll(/<[^>]*>/g, '')
    .trim()
const linksIn = (page: string) =>
  [...page.matchAll(/<h3><a href="([^"]*)"/g)].map(([, link]) => link)

const signedOut = async () => {
  const { browse } = await withMona()
  return browse
}

// docs/specs/004-interface-design/pages.md, "Where nothing is"
describe('an address at which nothing is, in a browser', () => {
  it('has a page with what comes near, and is still not found', async () => {
    const { browse } = await signedIn()
    const { status, page, headers } = await browse('/mona/harbor/1')

    expect([status, headingIn(page), linksIn(page)]).toEqual([
      404,
      'mona has no project called &quot;harbor&quot;.',
      ['/mona/harbour/1'],
    ])
    expect(headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(page).toContain('/_/account.js')
  })

  it('finds a project by what its makers call it', async () => {
    const { browse, ask } = await signedIn()
    const face = JSON.stringify({ name: 'The Quayside', picture: null })
    expect(await ask('/mona/harbour/face', { method: 'PUT', headers: mona, body: face })).toEqual([
      200,
      'It is known by that from now on.',
    ])
    expect(linksIn((await browse('/mona/quayside')).page)).toEqual(['/mona/harbour'])
  })

  it('tells nobody whether somebody else has something there', async () => {
    const { browse } = await signedIn()
    const [one, other] = [await browse('/hubot/tram'), await browse('/nobody/tram')]

    expect(one.page.replaceAll('hubot', 'nobody')).toBe(other.page)
    expect(one.page).toContain('Please let me in: my name at GitHub is mona')
    expect(one.page).toContain('/_/sign-in?to=%2Fhubot%2Ftram&amp;other=yes')
  })

  it('says of a project that was deleted where it can be restored', async () => {
    const { browse, does } = await signedIn()
    await does({ does: 'end', what: 'mona/harbour' })
    const { page } = await browse('/mona/harbour')

    expect(headingIn(page)).toBe('harbour was deleted.')
    expect(page).toContain('href="/mona#ending"')
  })

  it('goes by what an account is called today', async () => {
    const { browse, accounts } = await signedIn()
    accounts.rename('mona', 'quay')

    expect(headingIn((await browse('/mona/harbor')).page)).toBe(
      'quay has no project called &quot;harbor&quot;.',
    )
  })

  it('is a text for an agent, and one sentence for any other program', async () => {
    const { ask } = await withMona()
    const headers = { ...mona, accept: 'text/markdown' }
    const [status, text] = await ask('/mona/harbor', { headers })

    expect([status, text.split('\n')[0]]).toEqual([404, '# mona has no project called "harbor".'])
    expect((await ask('/mona/harbor?as=text', { headers: mona }))[1]).toBe(text)
    expect(await ask('/mona/harbor', { headers: mona })).toEqual([404, 'There is nothing here.'])
  })
})

describe('an answer in a few words, in a browser', () => {
  it.each([
    ['/_/nowhere.js', 404, 'There is nothing here.', 'for a letter may be missing', ['/']],
    [
      '/mona/harbour?days=many',
      400,
      'That was not understood.',
      '365.',
      ['/mona/harbour', '/mona', '/'],
    ],
  ])('is a page at %s', async (path, status, says, below, links) => {
    const browse = status === 404 ? await signedOut() : (await signedIn()).browse
    const answer = await browse(path, { headers: { referer: `${host}/mona` } })

    expect([answer.status, headingIn(answer.page)]).toEqual([status, says])
    expect(answer.page).toContain(below)
    for (const link of links) expect(answer.page).toContain(`href="${link}"`)
  })

  it('leads whoever was signed out meanwhile back to where they were', async () => {
    const browse = await signedOut()
    const answer = await browse('/mona/harbour/1', {
      method: 'POST',
      body: 'does=repair',
      headers: { origin: host, referer: `${host}/mona/harbour/1` },
    })

    expect([answer.status, headingIn(answer.page)]).toEqual([401, 'You are signed out.'])
    expect(answer.page).toContain('href="/_/sign-in?to=%2Fmona%2Fharbour%2F1"')
  })

  it('says why nothing changed, once', async () => {
    const { browse } = await signedIn()
    const { status, page } = await browse('/mona/harbour/9', {
      method: 'POST',
      body: 'does=repair',
      headers: { origin: host },
    })

    expect([status, headingIn(page)]).toEqual([409, 'Nothing changed.'])
    expect(page).toContain('There is no problem 9.')
    expect(page).not.toContain('Nothing changed:')
  })

  it('says when something broke, so that it can be found, and offers another try', async () => {
    const door = open({
      atHome: true,
      around: (inside) => ({
        ...inside,
        atHome: () => {
          throw new Error('the disk is full')
        },
      }),
    }).door
    const answer = await door(new Request('http://localhost/tram?a=1', { headers: { accept } }))
    const page = await answer.text()

    expect([answer.status, headingIn(page)]).toEqual([500, 'Something broke here.'])
    expect(page).toContain('It was written down at 11:00:00')
    expect(page).toContain('href="/tram?a=1"')
    expect(page).not.toContain('disk')
  })

  it('opens by itself once a new version is in its place', async () => {
    const page = AnswerPage.of({
      atHome: true,
      files,
      bounds: Promise.resolve("default-src 'none'"),
      now: () => now,
      zone: 'UTC',
    })
    const request = new Request('http://localhost/', { headers: { accept } })
    const answer = await page(request, beingRenewed())

    expect([answer.headers.get('refresh'), headingIn(await answer.text())]).toEqual([
      '2',
      'One moment.',
    ])
    expect(headingIn(await (await page(request, say(418, 'It is a teapot.'))).text())).toBe(
      'That did not work.',
    )
  })
})
