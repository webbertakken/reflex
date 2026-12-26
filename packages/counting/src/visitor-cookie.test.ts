import { describe, expect, it } from 'vitest'
import { VisitorCookie } from './visitor-cookie.ts'

const cookie = VisitorCookie.at('/reflex')

const at = (date: string) => new Date(`${date}T12:00:00Z`)

/** What a browser sends back of a cookie that it was given. */
const sent = (setCookie: string) => setCookie.split('; ')[0] ?? ''

const attributes = (setCookie: string) => setCookie.split('; ').slice(1)

describe('a visit', () => {
  it('is new without a cookie, and leaves three dates that anybody can read', () => {
    const { tells, setCookie } = cookie.visit(null, at('2026-10-07'))

    expect(tells).toEqual(['Day.New', 'Week.New', 'Month.New'])
    expect(sent(setCookie)).toBe('reflex=last=2026-10-07&first=2026-10&since=2026-10')
  })

  it('goes by the dates that the browser sends back', () => {
    const first = cookie.visit(null, at('2026-10-07'))
    const second = cookie.visit(sent(first.setCookie), at('2026-11-08'))
    const third = cookie.visit(sent(second.setCookie), at('2026-12-09'))

    expect(second.tells).toContain('Month.Returning')
    expect(third.tells).toContain('ThreeMonthsInARow')
    expect(sent(third.setCookie)).toBe('reflex=last=2026-12-09&first=2026-10&since=2026-10')
  })

  // visitors.md, "Who turns the dates into words"
  it('keeps the dates from every script and every other address, for 400 days from this visit', () => {
    const { setCookie } = cookie.visit(null, at('2026-10-07'))

    expect(attributes(setCookie)).toEqual([
      'Max-Age=34560000',
      'Path=/reflex',
      'HttpOnly',
      'Secure',
      'SameSite=Strict',
    ])
  })

  it('knows a visitor whose first visit was on the first day of a month', () => {
    const { setCookie } = cookie.visit(null, at('2026-10-01'))

    expect(cookie.visit(sent(setCookie), at('2026-10-02')).tells).toEqual(['Day.Returning'])
  })

  it('finds its own among the other cookies of the site', () => {
    const cookies = 'theme=dark; reflex=last=2026-10-07&first=2026-09&since=2026-09; reflexes=off'

    expect(cookie.visit(cookies, at('2026-10-08')).tells).toEqual(['Day.Returning'])
  })

  // visitors.md: how it is written is fixed for good.
  it('always reads what the first version wrote', () => {
    const written = 'reflex=last=2026-12-26&first=2026-10&since=2026-11'

    const { tells, setCookie } = cookie.visit(written, at('2027-01-02'))

    expect(tells).toEqual([
      'Day.Regained',
      'Week.Returning',
      'Month.Returning',
      'ThreeMonthsInARow',
      'After3Months',
    ])
    expect(sent(setCookie)).toBe('reflex=last=2027-01-02&first=2026-10&since=2026-11')
  })

  it.each([
    ['nothing', 'reflex='],
    ['something else', 'reflex=hello'],
    ['a day that no month has', 'reflex=last=2026-02-30&first=2026-01&since=2026-01'],
    ['a month that no year has', 'reflex=last=2026-10-07&first=2026-00&since=2026-10'],
    ['no last visit', 'reflex=first=2026-10&since=2026-10'],
    ['no first month', 'reflex=last=2026-10-07&since=2026-10'],
    ['no row of months', 'reflex=last=2026-10-07&first=2026-10'],
    ['a first month after the last visit', 'reflex=last=2026-10-07&first=2026-11&since=2026-11'],
    ['a row from before the first month', 'reflex=last=2026-10-07&first=2026-09&since=2026-08'],
    ['another cookie', 'not-reflex=last=2026-10-07&first=2026-10&since=2026-10'],
  ])('counts a cookie that holds %s as none', (_, broken) => {
    expect(cookie.visit(broken, at('2026-10-08'))).toEqual(cookie.visit(null, at('2026-10-08')))
  })
})

describe('the switch', () => {
  it('takes the dates away and leaves "off"', () => {
    expect(sent(cookie.off)).toBe('reflex=off')
    expect(cookie.isOff(sent(cookie.off))).toBe(true)
  })

  it('tells nothing while it is off, and stays off for 400 days from every visit', () => {
    expect(cookie.visit(sent(cookie.off), at('2026-10-07'))).toEqual({
      tells: [],
      setCookie: cookie.off,
    })
    expect(attributes(cookie.off)).toContain('Max-Age=34560000')
  })

  it('is on for a browser with dates, without a cookie, or with one that cannot be read', () => {
    const { setCookie } = cookie.visit(null, at('2026-10-07'))

    expect([sent(setCookie), null, 'reflex=hello'].map(cookie.isOff)).toEqual([false, false, false])
  })

  it('switched on again, takes the cookie away', () => {
    expect(sent(cookie.on)).toBe('reflex=')
    expect(attributes(cookie.on)).toContain('Max-Age=0')
    expect(attributes(cookie.on)).toContain('Path=/reflex')
  })
})
