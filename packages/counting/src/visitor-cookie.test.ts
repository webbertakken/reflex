import { describe, expect, it } from 'vitest'
import { VisitorCookie } from './visitor-cookie.ts'

const cookie = VisitorCookie.at('/reflex')

const at = (date: string) => new Date(`${date}T12:00:00Z`)

const isGone = (setCookie: string) => setCookie.includes('; Max-Age=0;')

/** What a browser sends back of the cookies that it was given. */
const sent = (setCookies: readonly string[]) =>
  setCookies
    .filter((one) => !isGone(one))
    .map((one) => one.split('; ')[0])
    .join('; ')

const attributes = (setCookie = '') => setCookie.split('; ').slice(1)

describe('a visit', () => {
  it('is new without a cookie, and leaves three dates that anybody can read', () => {
    const { tells, setCookies } = cookie.visit(null, at('2026-10-07'))

    expect(tells).toEqual(['Day.New', 'Week.New', 'Month.New'])
    expect(sent(setCookies)).toBe('reflex=last=2026-10-07&first=2026-10&since=2026-10')
  })

  it('goes by the dates that the browser sends back', () => {
    const first = cookie.visit(null, at('2026-10-07'))
    const second = cookie.visit(sent(first.setCookies), at('2026-11-08'))
    const third = cookie.visit(sent(second.setCookies), at('2026-12-09'))

    expect(second.tells).toContain('Month.Returning')
    expect(third.tells).toContain('ThreeMonthsInARow')
    expect(sent(third.setCookies)).toBe('reflex=last=2026-12-09&first=2026-10&since=2026-10')
  })

  // visitors.md, "Who turns the dates into words"
  it('keeps the dates from every script and every other address, for 400 days from this visit', () => {
    const { setCookies } = cookie.visit(null, at('2026-10-07'))

    expect(attributes(setCookies[0])).toEqual([
      'Max-Age=34560000',
      'Path=/reflex',
      'HttpOnly',
      'Secure',
      'SameSite=Strict',
    ])
  })

  it('knows a visitor whose first visit was on the first day of a month', () => {
    const { setCookies } = cookie.visit(null, at('2026-10-01'))

    expect(cookie.visit(sent(setCookies), at('2026-10-02')).tells).toEqual(['Day.Returning'])
  })

  it('finds its own among the other cookies of the site', () => {
    const cookies = 'theme=dark; reflex=last=2026-10-07&first=2026-09&since=2026-09; reflexes=off'

    expect(cookie.visit(cookies, at('2026-10-08')).tells).toEqual(['Day.Returning'])
  })

  // visitors.md: how it is written is fixed for good.
  it('always reads what the first version wrote', () => {
    const written = 'reflex=last=2026-12-26&first=2026-10&since=2026-11'

    const { tells, setCookies } = cookie.visit(written, at('2027-01-02'))

    expect(tells).toEqual([
      'Day.Regained',
      'Week.Returning',
      'Month.Returning',
      'ThreeMonthsInARow',
      'After3Months',
    ])
    expect(sent(setCookies)).toBe('reflex=last=2027-01-02&first=2026-10&since=2026-11')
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

// visitors.md, "What a browser carries"
describe('the cookies of a site that others show in a frame', () => {
  const framed = VisitorCookie.at('/reflex', { isFramed: true })

  it('go along there too, and are kept apart for each site that shows it', () => {
    const { setCookies } = framed.visit(null, at('2026-10-07'))

    for (const one of [...setCookies, ...framed.off, ...framed.on])
      expect(attributes(one).slice(1)).toEqual([
        'Path=/reflex',
        'HttpOnly',
        'Secure',
        'SameSite=None',
        'Partitioned',
      ])
  })
})

describe('the switch', () => {
  it('takes the dates away and leaves "off"', () => {
    expect(sent(cookie.off)).toBe('reflex-off=yes')
    expect(cookie.off.filter(isGone)).toEqual([expect.stringMatching(/^reflex=;.* Path=\/reflex;/)])
    expect(cookie.isOff(sent(cookie.off))).toBe(true)
  })

  it('tells nothing while it is off, and stays off for 400 days from every visit', () => {
    expect(cookie.visit(sent(cookie.off), at('2026-10-07'))).toEqual({
      tells: [],
      setCookies: cookie.off,
    })
    expect(attributes(cookie.off.at(-1))).toContain('Max-Age=34560000')
  })

  it('stays off for who said so before the switch had a cookie of its own', () => {
    const older = 'theme=dark; reflex=off; tint=red'

    expect(cookie.isOff(older)).toBe(true)
    expect(cookie.visit(older, at('2026-10-07'))).toEqual({ tells: [], setCookies: cookie.off })
    expect(cookie.on.filter(isGone)).toContainEqual(expect.stringMatching(/^reflex=;/))
  })

  it('stays off when a late answer to a visit brings the dates back, and takes those away', () => {
    const { setCookies } = cookie.visit(null, at('2026-10-07'))
    const both = sent([...cookie.off, ...setCookies])

    expect(both).toContain('reflex=last=2026-10-07')
    expect(cookie.isOff(both)).toBe(true)
    expect(cookie.visit(both, at('2026-10-08'))).toEqual({ tells: [], setCookies: cookie.off })
  })

  it('is on for a browser with dates, without a cookie, or with one that is not its own', () => {
    const { setCookies } = cookie.visit(null, at('2026-10-07'))
    const others = [
      null,
      'reflex=hello',
      'reflex=offer',
      'not-reflex=off',
      'reflex-off=yesterday',
      'not-reflex-off=yes',
    ]

    for (const one of [sent(setCookies), ...others]) expect(cookie.isOff(one)).toBe(false)
    expect(cookie.isOff('theme=dark; reflex-off=yes; tint=red')).toBe(true)
  })

  it('switched on again, takes all of it away', () => {
    expect(cookie.on.filter(isGone)).toHaveLength(2)
    expect(cookie.on.map((one) => one.split('; ')[0])).toEqual(['reflex=', 'reflex-off='])
    for (const one of cookie.on) expect(attributes(one)).toContain('Path=/reflex')
  })
})
