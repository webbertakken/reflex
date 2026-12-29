import { describe, expect, it } from 'vitest'
import { Secrets } from './secrets.ts'

const LONG = 'a1b2c3d4e5f6g7h8i9j0k1l2'

describe('a secret in a line', () => {
  it.each([
    ['a bearer token', `sent Bearer ${LONG} on`, 'sent Bearer <redacted> on'],
    ['a header', `authorization: Basic ${LONG}, next`, 'authorization: <redacted>, next'],
    ['a header of another kind', `Authorization=${LONG}; next`, 'Authorization=<redacted>; next'],
    ['a header in JSON', `{"authorization":"Own ${LONG}"}`, '{"authorization":"<redacted>"}'],
    ['a JWT', `for eyJhbGciOiJI.eyJzdWIiOiIx.c2ln-x here`, 'for <redacted> here'],
    ['a key of a model', `with sk-${LONG} here`, 'with <redacted> here'],
    ['a key of GitHub', `with ghp_${LONG} here`, 'with <redacted> here'],
    ['a newer key of GitHub', `with github_pat_${LONG} here`, 'with <redacted> here'],
    ['a key of Slack', `with xoxb-${LONG} here`, 'with <redacted> here'],
    ['a key of Amazon', 'with AKIAABCDEFGHIJKLMNOP here', 'with <redacted> here'],
    ['a field', '{"apiKey":"short","ship":"Ada"}', '{"apiKey":"<redacted>","ship":"Ada"}'],
    ['a pair in quotes', 'password="a b c" next', 'password="<redacted>" next'],
    [
      'a pair in single quotes',
      "{ password: 'a b, c', ship: 'Ada' }",
      "{ password: '<redacted>', ship: 'Ada' }",
    ],
    ['a pair', 'secret=short&ship=Ada', 'secret=<redacted>&ship=Ada'],
    [
      'a private key',
      'x\n-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----\ny',
      'x\n<redacted>\ny',
    ],
  ])('is blanked: %s', (_, line, kept) => {
    expect(Secrets.blank(line)).toBe(kept)
  })

  it('is blanked once, so that doing it again changes nothing', () => {
    const once = Secrets.blank(`token: ${LONG} authorization: Bearer ${LONG}`)

    expect(once).toBe('token: <redacted> authorization: <redacted>')
    expect(Secrets.blank(once)).toBe(once)
  })

  it('is no word that only speaks of one', () => {
    const line = 'the token was refused, and the password is asked again: 3 tokens left'

    expect(Secrets.blank(line)).toBe(line)
  })
})
