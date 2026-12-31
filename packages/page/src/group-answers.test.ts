import { HappenedPage, PageText, type DaysOfPage } from '@reflex/handover'
import {
  asleep,
  clock,
  course,
  event,
  hourly,
  sent,
  thereWith,
  today,
} from '@reflex/handover/ferry'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = {
  sentences: '/s',
  mono: '/m',
  script: '/x',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}
const setting = { files, zone: 'UTC', asked: {} }

const stopped = Array.from({ length: 20 }, () => 0)

/** So many groups of one name each, of which those from the first quiet one on stopped long ago. */
const groupsOf = (many: number, quietFrom = many) => {
  const numbers = Array.from({ length: many }, (_, nth) => nth)
  const daily = numbers.map((nth) =>
    event(['door', 'open', `${nth}`], nth < quietFrom ? course(9 + nth) : course(5, ...stopped)),
  )
  const names = numbers.map((nth) => ({
    events: [['door', 'open', `${nth}`]] as const,
    name: `Door ${nth}`,
    means: 'It opened.',
  }))
  const groups = names.map(({ name }, nth) => ({
    name: `Quay ${nth}`,
    means: 'How often?',
    holds: [name],
  }))
  return { daily, names: { names, groups } }
}

const pageOf = (there: Parameters<typeof thereWith>[0], span: DaysOfPage = 7) => {
  const page = HappenedPage.of('mona/ferry', thereWith(there), span, clock)
  return { html: PageHtml.ofHappened(page, setting), text: PageText.ofHappened(page) }
}

const quay = (name: string, more = {}) => ({
  events: [['quay', name]] as const,
  name: `Quay ${name}`,
  means: 'It was seen.',
  ...more,
})

const played = (...hours: readonly number[]) =>
  hourly(...hours, ...Array.from({ length: 9 }, () => 1))

// docs/specs/004-interface-design/parts.md, "The answers"
describe('the answers', () => {
  it('have a bar of three parts that are named under it, each with the way there', () => {
    const daily = ['/a/', '/b/', '/c/', '/d/', '/e/'].map((path, nth) =>
      event(['visit', 'page', path], course(50 - 9 * nth)),
    )
    const names = daily.map(({ event: one }) => ({
      events: [one],
      name: `At ${one[2]}`,
      means: 'It was seen.',
    }))
    const groups = [{ name: 'Seen', means: 'Which?', holds: names.map(({ name }) => name) }]
    const { html, text } = pageOf({ daily, names: { names, groups } })

    expect(missingIn(text, html)).toEqual([])
    expect(html.match(/<rect class="p\d"/g)).toHaveLength(3)
    expect(html).toContain('<h2>How it is used</h2>')
    expect(html).toMatch(
      /<li title="\/a\/">\s*<a href="\/mona\/ferry\/happened\/visit\/page\/%2Fa%2F\?days=7"/,
    )
    expect(readOf(html)).toMatch(/At \/a\/ 31 %.*and 2 more/)
  })

  it('stand whole for the first four of its makers, and the others are a press away', () => {
    const [four, five, eight] = [4, 5, 8].map((many) => pageOf(groupsOf(many)).html)

    expect(four?.match(/class="asked"/g)).toHaveLength(4)
    expect(four).not.toContain('class="briefly"')
    expect(eight?.match(/class="asked"/g)).toHaveLength(4)
    expect(readOf(String(five))).toContain('Also counted: Quay 4')
    expect(readOf(String(eight))).toContain('4 more, such as Quay 4, Quay 5, Quay 6')
  })

  it('leave to that press what is called bad, came hardly or has no question', () => {
    const names = [quay('left'), quay('shut', { more: 'bad' }), quay('rare')]
    const { html } = pageOf({
      daily: [
        event(['quay', 'left'], course(9)),
        event(['quay', 'shut'], course(9)),
        event(['quay', 'rare'], course(0, 9)),
        event(['door', 'open'], course(9)),
      ],
      names: {
        names,
        groups: names.map(({ name }) => ({ name, means: 'How many? By day.', holds: [name] })),
      },
    })

    expect(html.match(/class="asked"/g)).toHaveLength(1)
    expect(readOf(html)).toContain('Quay left How many? 63')
    expect(readOf(html)).toContain('Also counted: Quay shut, Quay rare, Everything else')
  })

  it('say of what came beside their number that they do not count it', () => {
    const group = { name: 'Quays', means: 'Which?', holds: ['Quay left', 'Quay shut'] }
    const left = { name: 'Left', means: 'How many?', holds: ['Quay left'] }
    const names = [quay('left'), quay('shut')]
    const { html } = pageOf({
      daily: [event(['quay', 'left'], course(9))],
      names: { names, groups: [left, { ...group, total: ['Quay shut'] }] },
    })

    expect(readOf(html)).toContain('Also counted: Quays Quays 0 of what it counts')
    expect(html).not.toContain('of which nothing came')
  })

  it('say what they count, and what one or two did over and over', () => {
    const games = ['chess', 'go', 'poker', 'binary'].map((game) => ['game', 'start', game] as const)
    const { html, text } = pageOf(
      {
        since: today - 3,
        daily: games.map((game) =>
          event(game, game[2] === 'binary' ? played(90, 25) : played(4, 5)),
        ),
        people: { counts: 'visitors', course: played(2, 3) },
        names: {
          names: [{ events: [['game', 'start']], name: 'Games started', means: 'One began.' }],
          groups: [
            { name: 'Games', means: 'Which?', holds: ['Games started'], called: ['game', 'games'] },
          ],
        },
      },
      1,
    )

    expect(readOf(html)).toMatch(/Games Which\? 54 ?games/)
    expect(readOf(html)).toMatch(
      /Without binary, 124 times: 90 of those came in one hour, from 2 visitors at most\./,
    )
    expect(missingIn(text, html)).toEqual([])
  })

  it('fold away those of which nothing came', () => {
    expect(readOf(pageOf(groupsOf(4, 2)).html)).toMatch(/2 of which nothing came Quay 2 ?, Quay 3/)
    expect(readOf(pageOf(groupsOf(4, 3)).html)).toContain('One of which nothing came Quay 3')
  })

  it('lead nowhere from a name that stands for several events', () => {
    const wrong = { events: [['send', 'fail'] as const], name: 'Failed', means: 'It failed.' }
    const start = { events: [sent.event], name: 'Sent', means: 'It was sent.' }
    const groups = [{ name: 'Sending', means: 'Well?', holds: ['Sent', 'Failed'] }]
    const lost = event(['send', 'fail', 'lost'], course(9))
    const { html } = pageOf({
      daily: [sent, asleep, lost],
      names: { names: [wrong, start], groups },
    })

    expect(html).toMatch(/<li\s*>\s*<span><i class="p1"><\/i><span\s*>Failed</)
  })

  it('have a row for each step, in the order of the steps', () => {
    const names = {
      names: ['Asked', 'Paid', 'Went'].map((name) => ({
        events: [['fare', name]] as const,
        name,
        means: 'One.',
      })),
      groups: [
        { name: 'Fares', means: 'Do they pay?', holds: ['Asked', 'Paid', 'Went'], inOrder: true },
      ],
    }
    const daily = ['Asked', 'Went'].map((step, nth) => event(['fare', step], course(6 - 4 * nth)))
    const [asked, ...others] = names.names
    const either = {
      name: 'Asked',
      means: 'Either.',
      events: [...(asked?.events ?? []), ['fare', 'Free'] as const],
    }
    const { html, text } = pageOf({ daily, names })
    const ofTwo = pageOf({
      daily: [...daily, event(['fare', 'Free'], course(1))],
      names: { ...names, names: [either, ...others] },
    })

    expect(missingIn(text, html)).toEqual([])
    expect(readOf(html)).toMatch(/Fares Do they pay\? 14 of 42 .*Asked 42 Went 14/)
    expect(html).toContain('/mona/ferry/happened/fare/Asked')
    expect(readOf(ofTwo.html)).toMatch(/Fares Do they pay\? 14 of 49 .*Asked 49 Went 14/)
  })
})
