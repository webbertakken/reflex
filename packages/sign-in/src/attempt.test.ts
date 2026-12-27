import { describe, expect, it } from 'vitest'
import { Attempt } from './attempt.ts'

const origin = 'https://reflex.example'

/** What a browser sends back of a `Set-Cookie`. */
const sent = (setCookie: string): string => `reflex-zone=UTC; ${setCookie.split(';')[0]}`

describe('an attempt to sign in', () => {
  it('is known again in the browser in which it began', () => {
    const attempt = Attempt.begin('/harbour/51?zone=Asia/Tokyo', origin)
    const cookie = Attempt.kept(attempt)

    expect(cookie).toMatch(
      /^__Host-reflex-attempt=[^;]+; Max-Age=600; Path=\/; HttpOnly; Secure; SameSite=Lax$/,
    )
    expect(Attempt.read(sent(cookie), attempt.state, origin)).toEqual(attempt)
  })

  it('is told apart from any other', () => {
    const [one, other] = [Attempt.begin('/', origin), Attempt.begin('/', origin)]

    expect(one.state).toMatch(/^[\da-f]{64}$/)
    expect(new Set([one.state, one.verifier, other.state, other.verifier]).size).toBe(4)
    expect(Attempt.read(sent(Attempt.kept(one)), other.state, origin)).toBeNull()
    expect(Attempt.read(sent(Attempt.kept(one)), null, origin)).toBeNull()
  })

  it.each([null, '', 'reflex-zone=UTC', '__Host-reflex-attempt=', '__Host-reflex-attempt=a.b./'])(
    'is none in the cookies %s',
    (cookies) => {
      expect(Attempt.read(cookies, '', origin)).toBeNull()
    },
  )

  it.each([
    ['/harbour/51?a=b', '/harbour/51?a=b'],
    [`${origin}/tram`, '/tram'],
    ['tram', '/tram'],
    [null, '/'],
    ['https://elsewhere.example/', '/'],
    ['//elsewhere.example/', '/'],
    [String.raw`/\elsewhere.example`, '/'],
    ['javascript:alert(1)', '/'],
    [`/?find=${'a'.repeat(1000)}`, '/'],
  ])('that began at %s goes back to %s', (to, back) => {
    expect(Attempt.begin(to, origin).to).toBe(back)
  })

  it('goes back within this Reflex, whatever a cookie holds', () => {
    const { state, verifier } = Attempt.begin('/', origin)
    const from = (to: string) =>
      Attempt.read(`__Host-reflex-attempt=${state}.${verifier}.${to}`, state, origin)?.to

    expect(from(encodeURIComponent('https://elsewhere.example/'))).toBe('/')
    expect(from('%')).toBe('/')
    expect(from('%2Ftram')).toBe('/tram')
  })

  it.each(['//reflex.example//evil.example/', '//reflex.example//reflex.example//evil.example/'])(
    'that began at %s does not leave this Reflex on its second reading either',
    (to) => {
      const attempt = Attempt.begin(to, origin)

      expect(Attempt.read(sent(Attempt.kept(attempt)), attempt.state, origin)?.to).toBe('/')
    },
  )

  it('is taken out of the browser once it is over', () => {
    expect(Attempt.gone).toContain('__Host-reflex-attempt=; Max-Age=0; Path=/;')
  })
})
