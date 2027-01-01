import { FirstPage, PageText, ProblemPage, Wording } from '@reflex/handover'
import {
  answer,
  clock,
  hoursOf,
  inHand,
  now,
  problem,
  repairedIn,
  since,
  whys,
} from '@reflex/handover/night'
import type { ProblemWhole, WhyInNews } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { lettersOf, missingIn, readOf } from './read-page.ts'
import { toTheLetter, versionOf } from './to-the-letter.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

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
  const whole = (
    about: Parameters<typeof problem>[1] = {},
    whysOfIt: readonly WhyInNews[] = [],
    names: { readonly changesAt?: string; readonly wrote?: ProblemWhole['wrote'] } = {},
  ) =>
    ProblemPage.of(
      'harbour',
      {
        written: [{ number: 12, all: 337, last: now - 120_000 }],
        wrote: [],
        notes: [],
        problem: problem(51, { hours: hoursOf({ 18: 7 }, { 20: 2 }), ...about }),
        history: [
          { at, did: { does: 'take', agent: 'mender-1' } },
          { at, did: { does: 'ask', agent: 'mender-1', question } },
        ],
        whys: whysOfIt,
        users: 'visits',
        ...names,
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
    for (const one of [says, counted, withoutYou])
      expect(read).toContain(lettersOf(Wording.text(one ?? [])))
    for (const { says: verdict, how } of [full.trend, full.inRuns ?? { says: '', how: '-' }])
      expect(read).toContain(lettersOf(verdict + how))
    expect(read).toContain('VersionCameoutRunsErrors105yesterday231090')
    expect(read).toContain('WhereitranAllofthemcameonubuntu2404')
    expect(read).toContain('nospaceleftondevicewhileunpackingarchive')
    expect(read).toContain('WhatwasaskedWhyfrom3versions')
    expect(read).toContain('LineVersionErrorssrcboardts4210417')
    expect(read).toContain('PageErrorsnews03news13')
    expect(read).toContain('1morepagehaderrors')
    expect(html).toContain('data-hours="0 0')
  })

  it('leads from each of its facts to that, and offers what can be done', () => {
    const html = problemIn(full)

    expect(html).toContain('<title>Downloads run out of disk while they unpack. harbour 51. Reflex')
    expect(html).toContain('<a class="fact" href="/harbour/51/errors">188</a>')
    expect(html).toMatch(/action="\/harbour\/51">[^]*?<button class="choice first"\s*>Let an agent/)
    expect(html).not.toContain('class="later"')
    expect(html).toContain('href="/harbour/51?as=text"')
  })

  it('has no orange button where nothing needs a person', () => {
    const html = problemIn(whole({ onlyCounted: true, standing: { state: 'only counted' } }))

    expect(html).toMatch(/<button class="choice"\s*>Let an agent repair it</)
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

    expect(html).toContain('<p class="more">1 version came out before those, with no error.</p>')
    expect(html).toContain('<p class="word">Answer it?</p>')
    expect(html).toContain('<q>Wait?\n\nOr not?</q>')
  })

  it('is not needed to know why an agent gave a repair back', () => {
    const { task } = whys.givenBack
    const back = problem(3, { standing: { state: 'waiting' }, task: { ...task, asks: 'repair' } })
    const page = PageHtml.of(FirstPage.of([answer('harbour', { waiting: [back] })], since, clock), {
      files,
      zone: 'UTC',
      asked: {},
    })

    expect(readOf(page)).toContain('An agent gave it back, so it waits for the next one.')
    expect(readOf(page)).toContain('I may not read the logs. said by finder-1, 07:40')
  })

  it('offers in orange to repair again what did not hold', () => {
    const back = { state: 'back', expected: 3, came: 9 } as const
    const html = problemIn(whole({ standing: back, task: repairedIn('1.0.5') }))

    expect(html).toMatch(/<button class="choice first"\s*>Let an agent repair it</)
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

  it('asks to close what stopped, in a calm colour, and says beside each choice what comes of it', () => {
    const html = problemIn(
      whole({ rate: { errors: 9, during: 9 * HOUR, silentFor: 5 * HOUR, goesOn: false } }),
    )

    expect(html).toMatch(/class="state calm">[^]*class="word">Close it\?<\/p>\s*<h1>/)
    expect(
      [...html.matchAll(/<button class="([^"]*)"\s*>([^<]*)<[^]*?<p>([^<]*)</g)].map((one) =>
        one.slice(1),
      ),
    ).toEqual([
      ['choice first', 'Close it', 'It is over. If an error comes again, Reflex asks you again.'],
      [
        'choice',
        'Let an agent repair it',
        'The next agent that is free repairs it, or asks you. It stopped already, so no count can prove that repair.',
      ],
      [
        'choice',
        'Only count it',
        'Nobody repairs it, and Reflex does not ask you again. Its errors are still counted.',
      ],
    ])
  })

  it('says under its name what somebody could not do', () => {
    const task = { ...repairedIn('1.0.5'), noticed: 'could not start' }

    expect(problemIn(whole({ task }))).toMatch(
      /<\/h1>\s*<p class="felt">In about 1 in \d+ runs somebody could not start, says mender-1\.<\/p>/,
    )
    expect(problemIn(whole({ harm: 'could not start', sentence: null }))).toMatch(
      /<h1[^>]*>\s*Somebody could not start\./,
    )
    expect(problemIn(full)).not.toContain('class="felt"')
  })

  it('has no orange where the first page says that it can wait', () => {
    const html = problemIn(
      whole({ rate: { errors: 1, during: 9 * HOUR, silentFor: 0, goesOn: false } }),
    )

    expect(html).toMatch(/class="state calm">[^]*class="word">Can wait<\/p>/)
    expect(html).toMatch(/<button class="choice first"\s*>Let an agent repair it</)
  })

  it('says why a repair proves less, in the page and in its text', () => {
    const page = whole({
      first: now - 9 * HOUR,
      rate: { errors: 9, during: 9 * HOUR, silentFor: 6 * HOUR, goesOn: false },
      standing: { state: 'proven', expected: 6 },
      task: repairedIn('1.0.5'),
      versions: [{ version: { name: '1.0.5', cameOut: now - 3 * HOUR }, errors: 0, runs: 9 }],
    })
    const says =
      'The last error came 3 hours before its repair was out, so it may have stopped by itself.'

    expect(problemIn(page)).toContain(`<p>${says}</p>`)
    expect(PageText.ofProblem(page)).toContain(`- doubt: ${says}`)
  })

  it('says how errors stopped that nobody repaired, beside what became of a repair before', () => {
    const stopped = { errors: 9, during: 9 * HOUR, silentFor: 5 * HOUR, goesOn: false }
    const html = problemIn(
      whole({
        rate: stopped,
        standing: { state: 'back', expected: 3, came: 2 },
        task: repairedIn('1.0.5'),
      }),
    )

    expect([...html.matchAll(/class="way" aria-labelledby="(\w+)"/g)].map(([, id]) => id)).toEqual([
      'way',
      'stopped',
    ])
    expect(html).toContain('How it stopped</h2>')
  })

  it('leads to what changed in the version without the errors, on the page and in its text', () => {
    const versions = [15, 0].map((errors, nth) => ({
      version: { name: `1.0.${nth}`, cameOut: now - (9 - nth) * HOUR },
      errors,
      runs: errors === 0 ? 9000 : 90,
    }))
    const page = whole({ versions, standing: { state: 'new' }, task: null }, [], {
      changesAt: 'https://code.example/tram/compare/{from}...{to}',
    })
    const to = 'https://code.example/tram/compare/1.0.0...1.0.1'

    expect(problemIn(page)).toContain(
      `<a href="${to}" rel="noreferrer">See what changed by then</a>`,
    )
    expect(PageText.ofProblem(page)).toContain(` See what changed by then: ${to}\n`)
  })

  it('has more than three versions behind a press, which says how many had it', () => {
    const versions = [3, 0, 2, 0].map((errors, nth) => ({
      version: { name: `1.0.${nth}`, cameOut: at + nth },
      errors,
      runs: 9,
    }))

    expect(problemIn(whole({ versions }))).toMatch(/<summary>2 of 4 had it<\/summary>/)
    const older = Array.from({ length: 12 }, (_, nth) => ({
      version: { name: `1.1.${nth}`, cameOut: at + 9 + nth },
      errors: 0,
      runs: 9,
    }))
    expect(problemIn(whole({ versions: [...versions, ...older] }))).toMatch(
      /<summary>2 of 16 had it<\/summary>/,
    )
    expect(problemIn(whole({ versions: versions.slice(1) }))).not.toContain('<summary>')
  })

  it('has red for what gets worse alone, and green for what stopped once that is proven', () => {
    const hours = hoursOf({ 12: 9 })
    const standing = { state: 'proven', expected: 6 } as const
    const proven = whole({ hours, standing, task: repairedIn('1.0.5') })

    const worse = whole({ first: now - 3 * DAY })
    expect(problemIn(worse)).toMatch(/<b class="bad"><svg[^]*?<\/svg>Getting worse/)
    expect(problemIn(full)).toMatch(/<b class=""><svg[^]*?<\/svg>It began 5½ hours ago/)
    const silent = { errors: 9, during: 12 * 3_600_000, silentFor: 10 * 3_600_000, goesOn: false }
    expect(problemIn(whole({ hours, first: now - 3 * DAY, rate: silent }))).toMatch(
      /<b class=""><svg[^]*?<\/svg>It stopped/,
    )
    expect(problemIn(proven)).toMatch(/<b class="good"><svg[^]*?<\/svg>It stopped/)
  })

  it('has all that is known besides under a heading of its own', () => {
    const html = problemIn(full)
    const parts = [...html.matchAll(/<h2 id="([a-z]+)">/g)].map(([, id]) => id)

    expect(parts).toEqual(['ran', 'versions', 'words', 'code', 'pages', 'written', 'asked', 'done'])
    expect(html).toContain(
      '<a class="more-of" href="/harbour/errors/12">337 lines, the last 2 minutes ago</a>',
    )
  })

  it('makes room for a large number, and says nothing of runs that nobody counted', () => {
    const version = { version: { name: '1.0.4', cameOut: at }, errors: 1_180_204, runs: 0 }
    const html = problemIn(whole({ errors: 1_180_204, versions: [version] }))

    expect(html).toContain('<p class="many long">')
    expect(html).not.toContain('in versions with this error')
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

  it('leads to what people wrote about it, letter for letter', () => {
    const wrote = [
      { number: 12, title: '<b>It</b>', reporter: { id: 'a', name: 'Ada', kind: 'account' } },
    ] as const
    const html = problemIn(whole({}, [], { wrote }))

    expect(html).toContain('Who wrote about it</h2>')
    expect(html).toContain('<a href="/harbour/reports/12"><q>&lt;b&gt;It&lt;/b&gt;</q></a>')
  })
})
