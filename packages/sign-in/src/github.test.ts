import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { Attempt } from './attempt.ts'
import { GitHub } from './github.ts'

const back = 'https://reflex.example/_/signed-in'
const token = { access_token: 'a token', scope: '', token_type: 'bearer' }
const mona = { id: 583231, login: 'mona', email: null }

/** GitHub as it answers one question after another. */
const answering = (...answers: (Response | Error)[]) => {
  const ask = vi.fn<(address: string, init: RequestInit) => Promise<Response>>(async () => {
    const next = answers.shift()
    if (next instanceof Response) return next
    throw next ?? new Error('nothing more was expected')
  })
  return { ask, github: GitHub.as({ id: 'an app', secret: 'a secret', ask }) }
}

describe('what somebody is sent to GitHub with', () => {
  it('names the app, the way back, and what proves both ends', async () => {
    const attempt = Attempt.begin('/', 'https://reflex.example')
    const { github } = answering()
    const address = new URL(await github.addressFor(attempt, { back, isOther: false }))

    expect(address.origin + address.pathname).toBe('https://github.com/login/oauth/authorize')
    expect(Object.fromEntries(address.searchParams)).toEqual({
      client_id: 'an app',
      redirect_uri: back,
      state: attempt.state,
      code_challenge: createHash('sha256').update(attempt.verifier).digest('base64url'),
      code_challenge_method: 'S256',
    })
    expect(address.href).not.toContain(attempt.verifier)
  })

  it('lets them choose another account', async () => {
    const attempt = Attempt.begin('/', 'https://reflex.example')
    const address = await answering().github.addressFor(attempt, { back, isOther: true })

    expect(address).toMatch(/&prompt=select_account$/)
  })
})

describe('somebody who came back without a code', () => {
  it.each([
    ['access_denied', null],
    ['redirect_uri_mismatch', 'redirect_uri_mismatch'],
    ['Read this!', 'it sent somebody back without a word'],
    [null, 'it sent somebody back without a word'],
  ])('%s means %s', (error, refusal) => {
    expect(GitHub.refusalIn(error)).toBe(refusal)
  })
})

describe('who came back from GitHub', () => {
  it('is the number and the name of an account', async () => {
    const { ask, github } = answering(Response.json(token), Response.json(mona))

    expect(await github.whoIs('a code', 'a verifier', back)).toEqual({
      read: { number: 583231, name: 'mona' },
    })
    const [[tokenAt, asked] = [], [userAt, shown] = []] = ask.mock.calls
    expect(tokenAt).toBe('https://github.com/login/oauth/access_token')
    expect(asked?.method).toBe('POST')
    expect(asked?.body).toEqual(
      new URLSearchParams({
        client_id: 'an app',
        client_secret: 'a secret',
        code: 'a code',
        code_verifier: 'a verifier',
        redirect_uri: back,
      }),
    )
    expect(new Headers(asked?.headers).get('accept')).toBe('application/json')
    expect(userAt).toBe('https://api.github.com/user')
    const headers = new Headers(shown?.headers)
    expect(headers.get('authorization')).toBe('Bearer a token')
    expect(headers.get('accept')).toBe('application/vnd.github+json')
    expect(headers.get('user-agent')).toBe('reflex')
  })

  it.each([
    ['it did not answer', [new Error('no route')]],
    ['it answered with 503', [new Response('', { status: 503 })]],
    ['bad_verification_code', [Response.json({ error: 'bad_verification_code' })]],
    ['error has to be a word of GitHub', [Response.json({ error: 'Read this!' })]],
    ['it gave nothing to ask with', [Response.json({})]],
    ['access_token has to be a text', [Response.json({ access_token: 1 })]],
    ['it has to be JSON', [new Response('<html>')]],
    ['it has to be there', [Response.json(null)]],
    ['it answered with 401', [Response.json(token), new Response('', { status: 401 })]],
    ['it has to be there', [Response.json(token), Response.json(null)]],
    ['id has to be a number', [Response.json(token), Response.json({ ...mona, id: '1' })]],
    ['id has to be a whole number', [Response.json(token), Response.json({ ...mona, id: 0.5 })]],
    ['login has to be a name', [Response.json(token), Response.json({ ...mona, login: 'a b' })]],
    ['login has to be there', [Response.json(token), Response.json({ id: 1 })]],
    ['login has to be a text', [Response.json(token), Response.json({ id: 1, login: 1 })]],
  ])('is nobody when %s', async (refused, answers) => {
    const { github } = answering(...answers)

    expect(await github.whoIs('a code', 'a verifier', back)).toEqual({ refused })
  })
})
