import { HappenedPage, PageText } from '@reflex/handover'
import { asleep, clock, course, event, sent, thereWith } from '@reflex/handover/ferry'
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

const pageOf = (there: Parameters<typeof thereWith>[0]) => {
  const page = HappenedPage.of('mona/ferry', thereWith(there), 7, clock)
  return { html: PageHtml.ofHappened(page, setting), text: PageText.ofHappened(page) }
}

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
    expect(html).toContain('<h2>Your questions</h2>')
    expect(html).toMatch(
      /<li title="\/a\/">\s*<a href="\/mona\/ferry\/happened\/visit\/page\/%2Fa%2F\?days=7"/,
    )
    expect(readOf(html)).toMatch(/At \/a\/ 31 %.*and 2 more/)
  })

  it('stand whole up to nine, and of more the others are a name with a number', () => {
    const [nine, ten] = [pageOf(groupsOf(9)).html, pageOf(groupsOf(10)).html]

    expect(nine.match(/class="asked"/g)).toHaveLength(9)
    expect(nine).not.toContain('class="briefly"')
    expect(ten.match(/class="asked"/g)).toHaveLength(8)
    expect(ten).toContain('class="briefly"')
  })

  it('have what changed first when there are many', () => {
    const { daily, names } = groupsOf(12)
    const risen = event(['door', 'open', '11'], course(9, 60, 62, 58, 60, 61, 30))
    const { html } = pageOf({ daily: [...daily.slice(0, -1), risen], names })

    expect(/class="asked">\s*<h3>\s*<a[^>]*>([^<]*)/.exec(html)?.[1]).toBe('Quay 11')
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
