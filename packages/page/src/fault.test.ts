import { FaultPage } from '@reflex/handover'
import { faultPageOf, faultSeen, lineSeen, lookedInto } from '@reflex/handover/fault'
import { problem } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const drawn = (page: FaultPage) => PageHtml.ofFault(page, { files, zone: 'UTC', asked: {} })
const htmlOf = (...of: Parameters<typeof faultPageOf>) => drawn(faultPageOf(...of))
const saying = (words: string) => htmlOf({ fault: { ...faultSeen.fault, words } })
const lineOf = (line: string) => htmlOf({ line: { ...lineSeen, line, fields: {}, fieldsAt: null } })

describe('the page of a fault', () => {
  it('has its words as its heading, and no word of a line as a tag', () => {
    const html = lineOf('<b>no</b> room')

    expect(html).toMatch(/<h1\s*>no room for <i title="Differs from line to line"\s*>3<\/i>/)
    expect(html).toContain('&lt;b&gt;no&lt;/b&gt; room')
    expect(html).toContain('<title>no room for 3 · mona/harbour · Reflex</title>')
  })

  it('says of which kind it is by a shape and a word', () => {
    const warning = htmlOf({ fault: { ...faultSeen.fault, level: 'warn', state: 'came back' } })

    expect(warning).toContain('<b>Warning 7, came back</b>')
    expect(htmlOf()).toContain('<b>Error 7, new</b>')
  })

  it('has its numbers in its text', () => {
    const page = faultPageOf()
    // The other times and the edges of the strip are choices, and no facts.
    const fault = drawn(page)
      .replace(/<nav class="times"[^]*?<\/nav>/, '')
      .replace(/<svg\s+class="strip"[^]*?<\/svg>/, '')
      .replace(/<p class="edges[^]*?<\/p>/, '')
      .replace(/^[^]*<h1/, '<main><h1')

    expect(missingIn(FaultPage.text(page), fault)).toEqual([])
  })

  it('has a form for each choice, and leads to its text and back to the list', () => {
    const html = htmlOf({}, 'within=7d')

    expect(html).toMatch(/<form method="post" action="\/mona\/harbour\/errors\/7"\s*>/)
    expect(html).toContain('<input type="hidden" name="does" value="resolve" />')
    expect(readOf(html)).toContain(
      'Resolve. You say that it is over. If it comes again, it is back in the list.',
    )
    expect(html).toContain('href="/mona/harbour/errors/7?within=7d&amp;as=text"')
    expect(html).toContain('class="back" href="/mona/harbour/errors?within=7d"')
  })

  it('leads to its problem where it is one, and to the way it stands there', () => {
    const html = htmlOf({ fault: { ...faultSeen.fault, problem: problem(51) } })

    expect(html).toContain('<a href="/mona/harbour/51">')
    expect(readOf(html)).toContain('It is problem 51:')
    expect(html).not.toContain('name="does"')
  })

  it('has its own columns with the time of each, and other times without them', () => {
    const html = htmlOf()

    expect(html).toContain('<title>10:45: 3 times</title>')
    expect(html).toMatch(/<rect\s+class="came"\s+x="1\.14"\s+y="27"\s+width="\.72"\s+height="13"/)
    expect(readOf(html)).toContain('At most 3 within 15 minutes')
    const twice = htmlOf({ fault: { ...faultSeen.fault, times: 2 } })
    expect(twice).toContain('aria-label="Which time"')
    expect(twice).not.toContain('class="strip"')
    expect(htmlOf({ fault: { ...faultSeen.fault, all: 1 } })).not.toContain(
      'aria-label="Which time"',
    )
  })

  it('has long words in smaller letters', () => {
    expect(saying('a'.repeat(121))).toMatch(/class="how-now one-fault error long"/)
    expect(saying('a'.repeat(120))).not.toMatch(/one-fault error long/)
  })

  it('says who asks what, what comes of an answer, and what the agent would choose', () => {
    const html = htmlOf(lookedInto.asking)
    const read = readOf(html)

    expect(html).toContain('<b>Error 7, waits for you</b>')
    expect(read).toContain('Ada, an agent, asks you: 09:00 Off the map, or grey?')
    expect(read).toContain('The agent goes on with what you choose.')
    expect(html).toMatch(/<button class="choice first full"\s*><b>Grey</)
    expect(html).toMatch(/<button class="choice full"\s*><b>Off the map</)
    expect(html).toContain('What was done so far')
  })

  it('has the answer of an agent, or that one was asked', () => {
    expect(readOf(htmlOf(lookedInto.answered))).toContain(
      'Ada, an agent, answers: 09:00 The quay is shut.',
    )
    const waiting = htmlOf(lookedInto.waiting)
    expect(readOf(waiting)).toContain('Asked 1 hour ago. It waits for an agent.')
    expect(waiting).toMatch(/<button class="choice full"\s*><b>Take it back</)
    expect(waiting).not.toContain('The agent goes on')
  })

  it('says how it divides only where it does', () => {
    expect(readOf(htmlOf())).toMatch(/Sources api 3 jobs 1/)
    const sources = [{ name: 'harbour-api', came: 4 }]
    expect(
      htmlOf({ fault: { ...faultSeen.fault, sources, arose: 'harbour-api' }, parts: [] }),
    ).not.toContain('aria-label="How it divides"')
  })

  it('leads to the other lines, where there are any', () => {
    expect(htmlOf()).toContain('<a href="?before=500#line">‹ Older</a>')
    expect(htmlOf({ nth: 1 })).toContain('<span aria-disabled="true">‹ Older</span>')
    expect(htmlOf({ kept: 1, nth: 1 })).not.toContain('aria-label="Which line"')
    expect(readOf(htmlOf({ line: null, around: null }))).toContain(
      'That line is not kept any more.',
    )
  })

  it('leads from each value to the lines that have it, and to those without', () => {
    const html = htmlOf()

    expect(html).toMatch(/aria-label="Only quay north"\s*>Only</)
    expect(html).toMatch(/aria-label="Without part berths"\s*>Without</)
    expect(htmlOf({ line: { ...lineSeen, part: null } })).not.toContain('Only part')
  })
})

const codeAt = (file: string, line: number, row: string) => ({
  file,
  line,
  first: line,
  rows: [row],
})

describe('a line on its page', () => {
  it('has what it says where the heading has another, what it carries, and folded as it was written', () => {
    const html = htmlOf()

    expect(html).not.toContain('class="its-words"')
    expect(html).toMatch(/<pre tabindex="0"\s*>\[berths\] no room for 3 \{&quot;ships&quot;/)
    expect(htmlOf({ fault: { ...faultSeen.fault, row: 'no room for 4' } })).toContain(
      '<p class="its-words">no room for 3</p>',
    )
  })

  it('is a stack, whose places of others are folded', () => {
    const one = lineOf('no\n  at moor (src/berths.ts:4:1)\n  at node:fs:9:1')
    const read = readOf(one)

    expect(read).toContain('moor src/berths.ts:4')
    expect(read).toContain('1 call outside your code')
    const many = readOf(lineOf('no\n  at src/a.ts:4:1\n  at node:fs:9:1\n  at node:fs:8:1'))
    expect(many).toContain('src/a.ts:4')
    expect(many).toContain('2 calls outside your code')
    expect(lineOf('no\n  at src/a.ts:4:1\nfor the tide is low')).toMatch(
      /src\/a\.ts:4[^]*<pre>for the tide is low<\/pre/,
    )
  })

  it('shows the code of the first place at once, and that of each other one when it is asked for', () => {
    const around = [codeAt('a.ts', 4, 'const x = 1'), codeAt('b.ts', 9, 'moor()')]
    const said = 'no\n  at x (/code/a.ts:4:1)\n  at /code/b.ts:9:1\n  at /code/c.ts:2:1'
    const html = htmlOf({
      line: { ...lineSeen, line: said, fieldsAt: null },
      code: { folders: ['/code'], editor: 'zed', around },
    })

    expect(html).toMatch(/a\.ts:4<\/a\s*><\/span\s*>\s*<ol class="code" tabindex="0"/)
    expect(html).not.toContain('The code at a.ts:4')
    expect(html).toContain('<span class="word">const</span> x = <span class="digits">1</span>')
    expect(html).toContain('<summary aria-label="The code at b.ts:9">')
    expect(html).not.toContain('The code at c.ts:2')
    expect(html).toContain('<a href="zed://file/code/a.ts:4">a.ts:4</a>')
  })

  it('is the log of a call, with its steps and its code', () => {
    const html = lineOf('Error\nCall log:\n  - waiting\n> 7 | moor()\n  8 | }')

    expect(html).toMatch(/<ol class="steps">\s*<li>waiting<\/li>/)
    expect(html).toMatch(/<li class="marked"\s*>\s*<i>7<\/i><code>moor\(\)<\/code>/)
    expect(html).toMatch(/<li\s*>\s*<i>8<\/i>/)
  })

  it('is the report of a crash', () => {
    const read = readOf(lineOf('Bun v1.4.2 (abc123) Linux x64\npanic: gone\nCPU: avx\noh no'))

    expect(read).toContain('panic: gone')
    expect(read).toContain('Bun 1.4.2 on Linux x64')
    expect(read).toContain('2 more rows of the report')
  })
})

const line = (number: number, says: string) => ({ ...lineSeen, number, line: says })

describe('the lines around one on its page', () => {
  const lines = [line(499, 'up\nand\nabout'), line(500, 'no\nroom'), line(501, 'gone')]
  const around = { number: 500, lines }

  it('stand below it, with that one marked', () => {
    const html = htmlOf({ around }, '', { around: 'same', earlier: 1, later: 1 })

    expect(html).toMatch(/<li class="row-of-line error" aria-current="true"\s*>/)
    expect(readOf(html)).toMatch(/up .*\+2 rows/)
    expect(readOf(html)).toMatch(/no .*\+1 row/)
    expect(html).toContain('>↑ Earlier lines</a>')
  })

  it('can be those of every source', () => {
    const read = readOf(htmlOf({ around }, '', { around: 'every' }))

    expect(read).toContain('Before and after it, from every source')
    expect(read).toContain('Show only the same source')
    expect(read).not.toContain('Earlier lines')
  })
})
