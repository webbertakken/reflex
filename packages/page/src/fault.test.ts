import { FaultPage } from '@reflex/handover'
import { faultPageOf, faultSeen, lineSeen } from '@reflex/handover/fault'
import { problem } from '@reflex/handover/night'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { missingIn, readOf } from './read-page.ts'

const files = { sentences: '/s', mono: '/m', script: '/x', wayIn: '/w', account: '/a', lines: '/l' }
const drawn = (page: FaultPage) => PageHtml.ofFault(page, { files, zone: 'UTC', asked: {} })
const htmlOf = (...of: Parameters<typeof faultPageOf>) => drawn(faultPageOf(...of))
const lineOf = (line: string) => htmlOf({ line: { ...lineSeen, line, fields: {}, fieldsAt: null } })

describe('the page of a fault', () => {
  it('has its words as its heading, and no word of a line as a tag', () => {
    const html = lineOf('<b>no</b> room')

    expect(html).toMatch(/<h1\s*>no room for <i>&lt;num&gt;<\/i>/)
    expect(html).toContain('&lt;b&gt;no&lt;/b&gt; room')
    expect(html).toContain('<title>no room for &lt;num&gt; · mona/harbour · Reflex</title>')
  })

  it('says of which kind it is by a shape and a word', () => {
    const warning = htmlOf({ fault: { ...faultSeen.fault, level: 'warn', state: 'came back' } })

    expect(warning).toContain('<b>Warning, came back</b>')
    expect(htmlOf()).toContain('<b>Error, new</b>')
  })

  it('has its numbers in its text', () => {
    const page = faultPageOf()
    // The bar and the strip are of the list, and are looked at there.
    const fault = drawn(page)
      .replace(/<div class="tools">[^]*?<section class="of-fault/, '<section class="of-fault')
      .replace(/^[^]*<h1/, '<main><h1')

    expect(missingIn(FaultPage.text(page), fault)).toEqual([])
  })

  it('has a form for each choice, and leads to its text and back to the list', () => {
    const html = htmlOf({}, 'within=7d')

    expect(html).toMatch(/<form method="post" action="\/mona\/harbour\/errors\/7"\s*>/)
    expect(html).toContain('<button name="does" value="resolve">Resolve</button>')
    expect(html).toContain('href="/mona/harbour/errors/7?within=7d&amp;as=text"')
    expect(html).toContain('class="back" href="/mona/harbour/errors?within=7d"')
  })

  it('leads to its problem where it is one, and to the way it stands there', () => {
    const html = htmlOf({ fault: { ...faultSeen.fault, problem: problem(51) } })

    expect(html).toContain('<a href="/mona/harbour/51">')
    expect(readOf(html)).toContain('It is problem 51:')
    expect(html).not.toContain('<button name="does"')
  })

  it('leads to the other lines, where there are any', () => {
    expect(htmlOf()).toContain('<a href="?before=500#line">Older</a>')
    expect(htmlOf({ nth: 1 })).toContain('<span aria-disabled="true">Older</span>')
    expect(readOf(htmlOf({ line: null }))).toContain('That line is not kept any more.')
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
  it('has its fields fainter, for they stand below it as well', () => {
    const html = htmlOf()

    expect(html).toMatch(
      /no room for 3 <i>\{&quot;ships&quot;:3,&quot;quay&quot;:&quot;north&quot;\}<\/i><\/pre/,
    )
    expect(htmlOf({ line: { ...lineSeen, fieldsAt: null } })).not.toContain('<i>{')
    expect(htmlOf({ line: { ...lineSeen, line: 'no {"a":1}\nroom', fieldsAt: 3 } })).toMatch(
      /<i>\{&quot;a&quot;:1\}<\/i>\nroom<\/pre/,
    )
  })

  it('is a stack, whose places of others are folded', () => {
    const one = lineOf('no\n  at moor (src/berths.ts:4:1)\n  at node:fs:9:1')
    const read = readOf(one)

    expect(read).toContain('moor src/berths.ts:4')
    expect(read).toContain('1 place in the runtime')
    const many = readOf(lineOf('no\n  at src/a.ts:4:1\n  at node:fs:9:1\n  at node:fs:8:1'))
    expect(many).toContain('src/a.ts:4')
    expect(many).toContain('2 places in the runtime')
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
    expect(html).toContain('>Earlier lines</a>')
    expect(html).not.toContain('>Lines around it</a>')
  })

  it('can be those of every source', () => {
    const read = readOf(htmlOf({ around }, '', { around: 'every' }))

    expect(read).toContain('Before and after it, from every source')
    expect(read).toContain('Only the same source')
    expect(read).not.toContain('Earlier lines')
  })
})
