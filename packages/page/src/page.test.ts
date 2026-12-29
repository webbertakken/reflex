import { FactPage, FirstPage, PageText, ProblemPage, Wording } from '@reflex/handover'
import {
  answer,
  askedWhys,
  clock,
  factNow,
  ferry,
  harbour,
  hoursOf,
  inHand,
  now,
  problem,
  repairedIn,
  since,
  tram,
  whys,
} from '@reflex/handover/night'
import type { WhyInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { lettersOf, missingIn, numbersIn, readOf } from './read-page.ts'
import { toTheLetter, versionOf } from './to-the-letter.ts'

const HOUR = 3_600_000

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const night = FirstPage.of([harbour, tram, ferry], since, clock)
const drawn = (page: FirstPage, asked: Record<string, string> = {}) =>
  PageHtml.of(page, { files, zone: 'UTC', asked })

const wondering = FirstPage.of([answer('harbour', {}, { whys: askedWhys })], since, clock)

/** The page of a fact at which somebody asked this. */
const factOf = (why: Extract<WhyInNews, { readonly measured: null }>) =>
  FactPage.of('harbour', factNow(why.fact, { value: why.value, why }), clock)

const drawnOf = (why: Parameters<typeof factOf>[0]) =>
  PageHtml.ofFact(factOf(why), { files, zone: 'UTC', asked: {} })

describe('who uses it, on a phone', () => {
  it('has room for the numbers alone', () => {
    expect(drawn(night)).toMatch(/about 9,655<\/a><span class="of"> repositories<\/span>/)
    expect(drawn(FirstPage.of([ferry], since, clock))).not.toContain('class="of">not')
  })
})
// agent-native.md, 3: "It holds when every number on the page is in the text."
describe('the page and its text', () => {
  const text = PageText.of(night)

  it('have the same numbers', () => {
    expect(numbersIn(readOf(drawn(night))).size).toBeGreaterThan(25)
    expect(missingIn(text, drawn(night))).toEqual([])
  })

  it.each([
    ['a night', night],
    ['whys', wondering],
  ])('have the same sentences: %s', (_, page) => {
    const read = lettersOf(readOf(drawn(page)))
    const sentences = page.parts.flatMap(({ things, more }) => [
      ...things.flatMap(({ project, number, says, about, stands, counted, withoutYou, said }) => [
        number === undefined ? project : `${project} ${number}`,
        ...[says, about, stands, counted, withoutYou].map((one) => Wording.text(one ?? [])),
        said ? `${said.words} said by ${said.by}, ${said.at}` : '',
      ]),
      Wording.text(more ?? []),
    ])

    expect(sentences.length).toBeGreaterThan(20)
    for (const sentence of sentences) expect(read).toContain(lettersOf(sentence))
  })

  it('have the same sentences at a fact', () => {
    const { says, about, how, stands } = factOf(whys.waiting)
    const read = readOf(drawnOf(whys.waiting))

    for (const said of [Wording.text(says), Wording.text(about), how, Wording.text(stands ?? [])])
      expect(read).toContain(said)
  })

  it('would be found out if one of them had a number that the other has not', () => {
    expect(missingIn(text, drawn(night).replace('188 errors', '189 errors'))).toEqual(['189'])
    expect(missingIn(text.replace(/## Who used it[^]*/, ''), drawn(night))).toContain('9,655')
  })
})

/** The names of all things, in their order, and whether they are open. */
const thingsOf = (page: string) =>
  [...page.matchAll(/<li class="thing" id="([^"]*)"> *<details( open)?/g)].map(([, name, open]) =>
    open === undefined ? name : `${name}, open`,
  )

const thing = (page: string, name: string): string =>
  new RegExp(`<li class="\\w+" id="${name}">[^]*?</li>`).exec(page)?.[0] ?? ''

// pages.md, "The first page is the handover"
describe('the page', () => {
  it('has what needs a person first, of which only the first is open', () => {
    expect(thingsOf(drawn(night))).toEqual([
      'harbour-51, open',
      'harbour-48',
      'tram-a-picture-that-is-gone',
      'tram-49',
    ])
  })

  it('says how many things need a person in orange, and in its name', () => {
    const page = drawn(night)

    expect(page).toContain('<h1><span class="you">Four things</span> need you.')
    expect(page).toContain(
      '<title>Four things need you. The rest went on without you. Reflex</title>',
    )
  })

  it('has no orange on it when nothing needs anybody', () => {
    const page = drawn(FirstPage.of([ferry], since, clock))

    expect(page).toContain('<h1>Nothing needs you.</h1>')
    expect(page).not.toMatch(/class="[^"]*(?:\byou\b|\bfirst\b)/)
    expect(thingsOf(page)).toEqual([])
  })

  it('opens what has to be checked when there is nothing to decide', () => {
    const back = answer('tram', { back: [problem(1), problem(2)] })

    expect(thingsOf(drawn(FirstPage.of([back], since, clock)))).toEqual(['tram-1, open', 'tram-2'])
  })

  it('names a project that did not answer', () => {
    const page = drawn(FirstPage.of([{ project: 'harbour', news: null }], since, clock))

    expect(page).toContain('Harbour did not answer, so nothing of it is counted here.')
  })

  it('says how many more there are than it shows', () => {
    const crowd = answer('harbour', { new: [1, 2, 3, 4, 5].map((nth) => problem(nth)) })

    expect(drawn(FirstPage.of([crowd], since, clock))).toContain('1 more needs you at')
  })

  it('asks for the same page with what was asked for before, but for the moment', () => {
    const page = drawn(night, { zone: 'UTC', since: 'x' })

    expect(page).toContain('href="/?zone=UTC&amp;since=2026-12-19T08%3A40%3A00.000Z"')
    expect(page).toContain('href="/?zone=UTC&amp;since=x&amp;as=text"')
    // Only who set it back has something to go back to.
    expect(page).toMatch(/href="\/\?zone=UTC"\s*>Since you last looked</)
    expect(drawn(night, { zone: 'UTC' })).not.toContain('Since you last looked')
  })

  it('has room for all that it can hold in 50 KB', () => {
    const full = Array.from({ length: 24 }, (_, hour) => 1 + (hour % 7))
    const crowded = (nth: number) =>
      problem(nth, {
        rate: { errors: 900, during: HOUR, silentFor: 0 },
        hours: { from: now - 23.67 * HOUR, came: full, missed: full },
        task: null,
      })
    const four = [1, 2, 3, 4].map(crowded)
    const projects = Array.from({ length: 12 }, (_, nth) =>
      answer(`project-${nth}`, { new: four, back: four, 'in hand': four }),
    )
    const page = drawn(FirstPage.of(projects, since, clock))

    expect(thingsOf(page)).toHaveLength(6)
    expect(new TextEncoder().encode(page).length).toBeLessThan(50 * 1024)
  })
})

// parts.md, "A thing to decide"
describe('a thing', () => {
  it('says what happens without this person before it offers a choice', () => {
    const [, open = ''] = thing(drawn(night), 'harbour-51').split('class="body"')
    const inOrder = ['class="words"', '188 errors', 'Without you', 'Let an agent']

    expect(inOrder.map((one) => open.indexOf(one))).toEqual(
      inOrder.map((one) => open.indexOf(one)).toSorted((one, other) => one - other),
    )
    expect(open).toContain('<span class="blank"><span class="vh">blank, </span>archive</span>')
  })

  it('asks the door for each choice by a form, and fills only the first', () => {
    const open = thing(drawn(night), 'harbour-51')

    expect(open.match(/<form method="post" action="\/harbour\/51">/g)).toHaveLength(2)
    expect(open).toContain('<input type="hidden" name="does" value="only count" />')
    expect(open.match(/class="choice first"/g)).toHaveLength(1)
  })

  it('shows what an agent asks, which of its choices it would make, and a way to wait', () => {
    const asking = thing(drawn(night), 'harbour-48')

    expect(asking).toMatch(/<q>Wait and try again, or download[^<]*<\/q>/)
    expect(asking).toContain('said by mender-1, 07:52')
    expect(asking.match(/what the agent would do/g)).toHaveLength(1)
    expect(asking).toMatch(/<a class="later" href="#tram-a-picture-that-is-gone"\s*>Later</)
  })

  it('shows its errors by the hour: small beside it, large in it, and tiny in a row', () => {
    const hours = hoursOf({ 20: 3 })
    const page = drawn(
      FirstPage.of(
        [answer('harbour', { new: [problem(1, { hours })], waiting: [problem(2, { hours })] })],
        since,
        clock,
      ),
    )
    const sizesOf = (id: string) =>
      [...thing(page, id).matchAll(/class="dots (\w+)"/g)].map(([, size]) => size)

    expect(sizesOf('harbour-1')).toEqual(['small', 'large'])
    expect(sizesOf('harbour-2')).toEqual(['tiny'])
  })

  it('shows the repairs that held, for a kind that asks for trust', () => {
    const trust = thing(drawn(night), 'tram-a-picture-that-is-gone')

    expect(trust.match(/class="mark good"/g)).toHaveLength(5)
    expect(trust.match(/class="mark you"/g)).toHaveLength(1)
    expect(trust).toContain('<input type="hidden" name="kind" value="a picture that is gone" />')
    expect(trust).toContain('action="/tram/trust"')
  })

  it('shows a blank as a box also where its known words are all that it is called by', () => {
    const [, heading = ''] = /<h3>([^]*?)<\/h3>/.exec(thing(drawn(night), 'harbour-48')) ?? []

    expect(heading).toContain('<span class="blank"><span class="vh">blank, </span>registry</span>')
  })

  it('has a red ring when its repair did not hold', () => {
    expect(thing(drawn(night), 'tram-49')).toContain('class="mark bad"')
  })

  it('is one line when it goes on without anybody, with a way back where there is one', () => {
    const waiting = answer('harbour', {
      waiting: [
        problem(7, {
          standing: { state: 'waiting' },
          task: { asks: 'repair', state: 'waiting', since: now },
        }),
      ],
      'in hand': [problem(8, { standing: { state: 'in hand' }, task: inHand() })],
    })
    const page = drawn(FirstPage.of([waiting], since, clock))

    expect(thing(page, 'harbour-7')).toMatch(/<button class="choice"\s*>Take it back</)
    expect(thing(page, 'harbour-8')).not.toContain('<button class="choice')
  })

  it('shows words of a stranger as words', () => {
    const words = '<script>alert(1)</script>'
    const page = drawn(
      FirstPage.of(
        [answer('harbour', { new: [problem(1, { sentence: { words, owner: 'project' } })] })],
        since,
        clock,
      ),
    )

    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(page).not.toContain('<script>')
  })
})

// parts.md, "A fact"
describe('a fact', () => {
  it('leads to its own address, where somebody can ask why', () => {
    const page = drawn(night)

    expect(page).toContain('<a class="fact" href="/harbour/51/errors">188 errors</a>')
    expect(page).toContain('<a class="fact" href="/tram/49/rate">about 6 more errors</a>')
    expect(page).toContain('<a class="fact" href="/harbour/2026-11/came-back">95 %</a>')
  })

  it('says in place how it was counted when nobody can ask after it', () => {
    const page = drawn(night)
    const pressed = [...page.matchAll(/popovertarget="([^"]*)"/g)].map(([, name]) => name)

    expect(pressed).toEqual(['how-came', 'how-proven', 'how-failed'])
    for (const name of pressed)
      expect(page).toMatch(new RegExp(`<p class="sheet" id="${name}" popover`))
  })

  it('is no button inside of what is pressed as a whole', () => {
    const summaries = drawn(night).match(/<summary>[^]*?<\/summary>/g) ?? []

    expect(summaries).toHaveLength(4)
    for (const summary of summaries) expect(summary).not.toMatch(/<button|<a /)
  })

  it('has what was done folded under it, once an agent had it', () => {
    const did = { does: 'answer', agent: 'finder-1', words: 'In 1.0.3.\n\nNot before.' } as const
    const fact = factNow({ problem: 51, name: 'versions' }, { history: [{ at: since, did }] })
    const html = PageHtml.ofFact(FactPage.of('harbour', fact, clock), {
      files,
      zone: 'UTC',
      asked: {},
    })

    expect(html).toMatch(/<details>\s*<summary>What was done<\/summary>/)
    expect(html).toContain('<p>finder-1 answered.</p>')
    expect(html).toContain('<q>In 1.0.3.\n\nNot before.</q>')
    expect(drawnOf(whys.waiting)).not.toContain('What was done')
  })

  it('has a page of its own, which says and offers all that its text does', () => {
    const fact = factOf(whys.answered)
    const html = PageHtml.ofFact(fact, { files, zone: 'UTC', asked: { zone: 'UTC' } })

    expect(html).toContain('<title>3 versions, harbour. Reflex</title>')
    expect(html).toContain('href="/harbour/51/versions?zone=UTC&amp;as=text"')
    expect(readOf(html)).toContain('harbour 51. Downloads run out of disk while they unpack.')
    expect(html).toContain('1.0.3.\n\nIt is never emptied.</q>')
    expect(html).toMatch(
      /<form method="post" action="\/harbour\/51\/versions">\s*<input type="hidden" name="does" value="why" \/>/,
    )
    for (const number of PageText.ofFact(fact).match(/\d[\d:.]*/g) ?? [])
      expect(html).toContain(number)
  })

  it('fills the first choice in orange only while an agent waits for one', () => {
    expect(drawnOf(whys.asking)).toContain('<button class="choice first">Yes</button>')
    expect(drawnOf(whys.asking)).toContain('<p class="below"> harbour. Who used it in November.')
    expect(drawnOf(whys.waiting)).toContain('<button class="choice">Take it back</button>')
  })

  it('offers nothing where nothing can be done', () => {
    const { task } = whys.inHand
    if (task.state !== 'in hand') throw new Error('it is not in hand')
    const alive = { ...whys.inHand, task: { ...task, lastSign: now } }

    expect(drawnOf(alive)).not.toContain('class="choices"')
  })
})

const problemIn = (page: ProblemPage) => PageHtml.ofProblem(page, { files, zone: 'UTC', asked: {} })

// pages.md, "The page of a problem"
describe('the path of a file', () => {
  it('goes on another line behind a slash, and stays words whatever is in it', () => {
    expect(toTheLetter('src/<b>/board.ts').html).toBe(
      '<code>src/<wbr />&lt;b&gt;/<wbr />board.ts</code>',
    )
    expect(toTheLetter('1.0.4').html).toBe('<code>1.0.4</code>')
  })
})

describe('a version', () => {
  it('is its name, and a digest of a commit is known by its first letters', () => {
    const digest = '0123456789abcdef0123456789abcdef01234567'

    expect(versionOf(digest).html).toBe(`<code title="${digest}">0123456</code>`)
    expect(versionOf('1.0.4').html).toBe('<code>1.0.4</code>')
  })
})

describe('the page of a problem', () => {
  const at = now - 60_000
  const question = { words: 'Wait?\n\nOr not?', choices: ['Yes', 'No'], pick: 1 }
  const whole = (about: Parameters<typeof problem>[1] = {}, whysOfIt: readonly WhyInNews[] = []) =>
    ProblemPage.of(
      'harbour',
      {
        written: [{ number: 12, all: 337, last: now - 120_000 }],
        problem: problem(51, { hours: hoursOf({ 18: 7 }, { 20: 2 }), ...about }),
        history: [
          { at, did: { does: 'take', agent: 'mender-1' } },
          { at, did: { does: 'ask', agent: 'mender-1', question } },
        ],
        whys: whysOfIt,
        users: 'visits',
      },
      clock,
    )
  const full = whole(
    {
      ranOn: [{ platform: 'ubuntu', version: '24.04', errors: 188 }],
      spots: [{ file: 'src/board.ts', line: 42, version: '1.0.4', errors: 17 }],
      pages: Array.from({ length: 11 }, (_, nth) => ({ page: `/news/${nth}`, errors: 3 })),
    },
    [whys.answered],
  )

  it('has the rounds of what was measured in the place of errors, versions and platforms', () => {
    const measured = { over: [], isOpen: true, furthest: null }
    const page = whole({ place: 'measured', measured, spots: [], pages: [] })
    const rows = [
      {
        name: 'City map',
        was: '73 of 50 ms',
        before: null,
        over: '20 of 22',
        how: null,
        path: 'a',
      },
    ]
    const rounds = { rows, range: '7802615..499aaea', known: [], of: null }
    const html = problemIn({ ...page, measured: rounds })
    const read = readOf(html)

    for (const said of ['What was measured', 'City map', '73 of 50 ms', '20 of 22']) {
      expect(read).toContain(said)
    }
    expect(html).toContain('7802615..499aaea')
    expect(html).not.toMatch(/id="(?:ran|versions)"|class="many/)
    expect(problemIn({ ...page, measured: { ...rounds, range: null } })).not.toContain('git log')
  })

  it('has every number and every sentence of its text, but for the hours, which are dots', () => {
    const text = PageText.ofProblem(full)
    const html = problemIn(full)
    const read = lettersOf(readOf(html))

    expect(missingIn(text, html)).toEqual([])
    for (const { says, said = '' } of full.done) {
      expect(read).toContain(lettersOf(Wording.text(says)))
      expect(read).toContain(lettersOf(said))
    }
    const { says, counted, withoutYou } = full.thing
    for (const one of [says, counted, withoutYou, full.where])
      expect(read).toContain(lettersOf(Wording.text(one ?? [])))
    for (const { says: verdict, how } of [full.trend, full.inRuns ?? { says: '', how: '-' }])
      expect(read).toContain(lettersOf(verdict + how))
    expect(read).toContain('VersionCameoutRunsErrors105yesterday231090')
    expect(read).toContain('PlatformErrorsubuntu')
    expect(read).toContain('nospaceleftondevicewhileunpackingarchive')
    expect(read).toContain('WhatwasaskedWhyfrom3versions')
    expect(read).toContain('ubuntu2404188')
    expect(read).toContain('LineVersionErrorssrcboardts4210417')
    expect(read).toContain('PageErrorsnews03news13')
    expect(read).toContain('1morepagehaderrors')
    expect(html).toContain('data-hours="0 0')
  })

  it('leads from each of its facts to that, and offers what can be done', () => {
    const html = problemIn(full)

    expect(html).toContain('<title>Downloads run out of disk while they unpack. harbour 51. Reflex')
    expect(html).toContain('<a class="fact" href="/harbour/51/errors">188</a>')
    expect(html).toMatch(/action="\/harbour\/51">[^]*?<button class="choice first">Let an agent/)
    expect(html).not.toContain('class="later"')
    expect(html).toContain('href="/harbour/51?as=text"')
  })

  it('has no orange button where nothing needs a person', () => {
    const html = problemIn(whole({ onlyCounted: true, standing: { state: 'only counted' } }))

    expect(html).toContain('<button class="choice">Let an agent repair it</button>')
    expect(html).toContain('<div class="state calm">')
  })

  it('leaves out what is not there', () => {
    const words = 'the code does not compile'
    const bare = whole({ hours: hoursOf({}), sentence: { words, owner: 'user' } })
    const html = problemIn(bare)

    for (const one of [
      'class="chart"',
      'class="choices"',
      'class="words"',
      'What was asked',
      'Platform',
      '#asked',
    ])
      expect(html).not.toContain(one)
  })

  it('quotes what an agent said, and says how many versions there are besides', () => {
    const versions = Array.from({ length: 13 }, (_, nth) => ({
      version: { name: `1.0.${nth}`, cameOut: at },
      errors: 0,
      runs: 9,
    }))
    const html = problemIn(
      whole({ versions, task: inHand(question), standing: { state: 'in hand' } }),
    )

    expect(html).toContain('<p class="more">1 version came out before those.</p>')
    expect(html).toContain('<p class="word">Answer it?</p>')
    expect(html).toContain('<q>Wait?\n\nOr not?</q>')
  })

  it('is not needed to know why an agent gave a repair back', () => {
    const { task } = whys.givenBack
    const back = problem(3, { standing: { state: 'waiting' }, task: { ...task, asks: 'repair' } })
    const page = drawn(FirstPage.of([answer('harbour', { waiting: [back] })], since, clock))

    expect(readOf(page)).toContain('An agent gave it back, so it waits for the next one.')
    expect(readOf(page)).toContain('I may not read the logs. said by finder-1, 07:40')
  })

  it('offers in orange to repair again what did not hold', () => {
    const back = { state: 'back', expected: 3, came: 9 } as const
    const html = problemIn(whole({ standing: back, task: repairedIn('1.0.5') }))

    expect(html).toContain('<button class="choice first">Let an agent repair it</button>')
    expect(html).toContain('<div class="state asks">')
    expect(html).toContain('<p class="word">Came back</p>')
  })

  it('says what it asks first, on the colour of whom that is for', () => {
    const task = repairedIn('1.0.5')
    const proven = whole({ standing: { state: 'proven', expected: 6 }, task })
    const proving = whole({
      standing: { state: 'being proven', expected: 1, thirds: 2, runs: 9, needed: 12, since: at },
      task,
    })

    expect(problemIn(full)).toMatch(/class="state asks">[^]*class="word">Repair it\?<\/p>\s*<h1>/)
    expect(problemIn(proven)).toMatch(/class="state well">[^]*class="word">Solved</)
    expect(problemIn(proving)).toMatch(/class="state calm">[^]*class="thirds"[^>]*><path/)
  })

  it('has red for what gets worse alone, and green for what stopped once that is proven', () => {
    const hours = hoursOf({ 12: 9 })
    const standing = { state: 'proven', expected: 6 } as const
    const proven = whole({ hours, standing, task: repairedIn('1.0.5') })

    expect(problemIn(full)).toMatch(/<b class="bad"><svg[^]*?<\/svg>Getting worse/)
    expect(problemIn(whole({ hours }))).toMatch(/<b class=""><svg[^]*?<\/svg>It stopped/)
    expect(problemIn(proven)).toMatch(/<b class="good"><svg[^]*?<\/svg>It stopped/)
  })

  it('leads to each part by an icon and a word', () => {
    const html = problemIn(full)
    const ways = [...html.matchAll(/<a href="#([a-z]+)">/g)].map(([, id]) => id)

    expect(ways).toEqual(['ran', 'versions', 'words', 'code', 'pages', 'written', 'asked', 'done'])
    for (const id of ways) expect(html).toContain(`<h2 id="${id}">`)
    expect(html).toContain(
      '<a class="more-of" href="/harbour/errors/12">337 lines, the last 2 minutes ago</a>',
    )
  })

  it('makes room for a large number, and says nothing of runs that nobody counted', () => {
    const version = { version: { name: '1.0.4', cameOut: at }, errors: 1_180_204, runs: 0 }
    const html = problemIn(whole({ errors: 1_180_204, versions: [version] }))

    expect(html).toContain('<p class="many long">')
    expect(html).not.toContain('of the versions that have it')
  })

  it('shows the face of a platform, or as much room beside others that have one', () => {
    const [ubuntu, docker] = ['ubuntu', 'docker'].map((platform) => ({
      platform,
      version: null,
      errors: 1,
    }))
    if (ubuntu === undefined || docker === undefined) throw new Error('there are two')

    expect(problemIn(whole({ ranOn: [ubuntu, docker] })).match(/class="face"/g)).toHaveLength(2)
    expect(problemIn(whole({ ranOn: [docker] }))).not.toContain('class="face"')
  })

  it('marks no hours as those that somebody was away, for it tells of no such time', () => {
    expect(problemIn(full)).toContain('class="dots large"')
    expect(problemIn(full)).not.toContain('class="away"')
  })

  it('is one press away from the first page', () => {
    const page = drawn(night)

    expect(page).toContain('<a href="/harbour/42">The licence file is written again.</a>')
    expect(page).toContain('<a class="more-of" href="/harbour/51">More about it</a>')
    expect(page).not.toContain('href="/tram/trust"')
    expect(drawn(wondering)).toContain('<a class="id" href="/harbour/51">51</a>')
  })
})

// parts.md, "A why"
describe('a why on the first page', () => {
  const page = drawn(wondering)

  it('has a place, a fact and choices of its own beside those of its problem', () => {
    expect(page).toContain('id="harbour-51-versions"')
    expect(page).toContain('Why from <a class="fact" href="/harbour/51/versions">3 versions</a>?')
    expect(page).toContain('action="/harbour/51/errors"')
    expect(page).toContain('action="/harbour/2026-11/came-back"')
    expect(page).toContain('id="harbour-2026-11-came-back"')
  })

  it('says what it is about, also while its agent asks something', () => {
    const asking = { ...whys.asking, fact: whys.waiting.fact, about: whys.waiting.about }
    const all = { ...askedWhys, asking: { all: 1, first: [asking] } }
    const html = drawn(FirstPage.of([answer('harbour', {}, { whys: all })], since, clock))

    expect(html).toContain('<p class="quiet">Downloads run out of disk while they unpack.</p>')
  })

  it('tells who gave the answer', () => {
    expect(readOf(page)).toContain('It is never emptied. said by finder-1, 07:40')
  })
})
