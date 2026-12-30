import type { EventByDay, HappenedThere, News, ProjectWhole, UsedIn } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import * as ferry from './ferry.ts'
import { answer, clock, nothingThere, problem, pulseOf, wholeOf } from './night.ts'
import { PageText } from './page-text.ts'
import { ProjectPage } from './project-page.ts'
import { Wording } from './wording.ts'

const november = 2026 * 12 + 10

const month = (nth: number, used: Partial<UsedIn> = {}): UsedIn => ({
  period: { month: november - nth },
  by: 1000 - 100 * nth,
  fresh: 400,
  cameBack: 0.5,
  threeMonths: 200,
  ...used,
})

const pageOf = (used: Partial<ProjectWhole['usedOverTime']> = {}, news: Partial<News> = {}) =>
  ProjectPage.of('tram', wholeOf({ users: 'visitors', ...news }, used), nothingThere, clock)
const chartOf = (...args: Parameters<typeof pageOf>) => pageOf(...args).months?.chart ?? []
const visit = (kind: string, path: string, count: number) =>
  ferry.event(['visit', kind, path], ferry.course(0, count, 0))
const textOf = (fast: ProjectPage['fast']) => PageText.ofProject({ ...pageOf(), fast })
const cameOn = (...pages: readonly string[]) => ({
  pages: pages.map((path) => ({ page: path, errors: 1 })),
})
const footOf = (page: ProjectPage) => page.foot.map(Wording.text)
const comesBack = ({ months }: ProjectPage) => months && Wording.text(months.says)

// docs/specs/004-interface-design/pages.md, "The page of a project"
describe('the page of a project', () => {
  it('tells an agent who used it by the month, the week and the day', () => {
    const page = pageOf({
      months: [month(0), month(1, { cameBack: null, threeMonths: null })],
      weeks: [{ period: { week: 2969 }, by: 90, fresh: 30, cameBack: 0.61, threeMonths: null }],
      days: [{ period: { day: 20_787 }, by: 9, fresh: 3, cameBack: null, threeMonths: null }],
    })

    expect(PageText.ofProject(page))
      .toBe(`# tram is well. 612 visits in 24 hours, the day before 604.

- project: tram
- Ran in all 24 hours.
- The last message came 2 seconds ago.
- autofix: off. Each problem waits for you. With autofix it goes to an agent by itself, once, however many errors it has.

## Who comes back

50 % of the visitors of October came back in November.

## By the month

|  | Visitors | New | Came back | Three months in a row |
| --- | --- | --- | --- | --- |
| November, 2026-11 | 1,000 | 400 | 50 % | 200 |
| October, 2026-10 | 900 | 400 | not known | not known |

## By the week

|  | Visitors | New | Came back |
| --- | --- | --- | --- |
| Week of 23 November, 2026-W48 | 90 | 30 | 61 % |

## By the day

|  | Visitors | New | Came back |
| --- | --- | --- | --- |
| 30 November, 2026-11-30 | 9 | 3 | not known |
`)
  })

  it('says what it can of the last whole month', () => {
    const [first, repositories] = [month(0, { cameBack: null }), { users: 'repositories' } as const]

    expect(comesBack(pageOf())).toBeNull()
    expect(comesBack(pageOf({ months: [first] }))).toBe('1,000 visitors came in November.')
    expect(comesBack(pageOf({ months: [first] }, repositories))).toBe(
      'About 1,000 repositories came in November.',
    )
    expect(comesBack(pageOf({ months: [month(0, { by: 0 }), month(1)] }))).toBe(
      'No visitor came in November.',
    )
    const pulse = pulseOf({ counts: 'repositories', each: [4], lately: null })
    expect(comesBack(pageOf({ months: [month(0), month(1)] }, { ...repositories, pulse }))).toBe(
      '50 % of the repositories of October came back in November.',
    )
  })

  it('says of visits how many there were, and no more', () => {
    const nothing = { fresh: null, cameBack: null, threeMonths: null }
    const page = pageOf({ months: [month(0, nothing), month(1, nothing)] }, { users: 'visits' })

    expect(comesBack(page)).toBe('1,000 visits came in November.')
    expect(page.tables).toMatchObject([
      { heads: [{ name: 'Visits' }], rows: [{ counts: [{}] }, {}] },
    ])
    expect(page.tables[0]?.rows[0]?.counts).toHaveLength(1)
  })

  it('says nothing of messages where none ever comes', () => {
    expect(PageText.ofProject(pageOf({}, { lastMessage: null })))
      .toBe(`# tram is well. 612 visits in 24 hours, the day before 604.

- project: tram
- Ran in all 24 hours.
- Who comes back is told once a whole month is over.
- autofix: off. Each problem waits for you. With autofix it goes to an agent by itself, once, however many errors it has.
`)
  })
})

const many = (first: number) => ({
  all: 20,
  first: Array.from({ length: 12 }, (_, nth) => problem(first + nth)),
})

describe('the problems on the page of a project', () => {
  const its = { words: 'not your file: [file]', owner: 'user' } as const
  const { news } = answer('tram', { back: [problem(41)], waiting: [problem(7)], new: [problem(9)] })
  const counted = [problem(3, { sentence: its, errors: 1 }), problem(5, { onlyCounted: true })]
  const page = ProjectPage.of('tram', wholeOf(news ?? {}, {}, counted), nothingThere, clock)

  it('stand in the parts of the first page, and what is only counted after them', () => {
    expect(
      page.parts.map(({ name, things }) => [name, ...things.map(({ number }) => number)]),
    ).toEqual([
      ['Decide', 9, 41],
      ['Look', 7],
      ['Only counted', 3, 5],
    ])
  })

  it('are in its text, with how many of them need a person', () => {
    const text = PageText.ofProject(page)

    expect(text).toContain(
      '- Who comes back is told once a whole month is over.\n- Two things need you.\n',
    )
    expect(text).toContain('## Decide\n\n- tram/9: Downloads run out of disk while they unpack.\n')
    expect(text).toContain(`## Only counted

- tram/3, only counted: Not your file: [file].
  - stands: 1 error since 03:12. It is an error of its user.
- tram/5, only counted: Downloads run out of disk while they unpack.
  - stands: 188 errors since 03:12, none of them in the last 24 hours. Somebody chose to only count it.
`)
  })

  it('say on which pages they came, and mark those in the ranking until they are repaired', () => {
    const { news: ofFerry } = answer('ferry', {
      waiting: [problem(7, cameOn('/notes/hook', '/notes/', '/news'))],
      repaired: [problem(8, cameOn('/notes/'))],
    })
    const daily = [
      visit('part', '/notes', 9),
      visit('page', '/notes/hook', 5),
      visit('page', '/notes/', 4),
    ]
    const there = ferry.thereWith({ daily })
    const text = PageText.ofProject(
      ProjectPage.of(
        'ferry',
        wholeOf(ofFerry ?? {}, {}, [problem(5)]),
        there,
        Clock.at(ferry.now, 'UTC'),
      ),
    )

    expect(text).toContain('  - on: Hook and 2 other pages\n')
    expect(text).toContain('  - on: Notes\n')
    expect(text.match(/- on: /g)).toHaveLength(2)
    expect(text).toContain(
      '  - Hook: 5, event visit/page/%2Fnotes%2Fhook, broken by problem 7: Downloads run out',
    )
    expect(text).toContain(
      '  - Overview: 4, event visit/page/%2Fnotes%2F, broken by problem 7: Downloads',
    )
  })

  it('are more than on the first page, and what has no room is counted without a name', () => {
    const { problems } = wholeOf({}).news
    const crowd = {
      ...wholeOf({
        problems: { ...problems, new: many(1), back: many(21), waiting: many(41) },
        pressing: { new: 20, back: 15 },
        trusts: [{ kind: 'x', held: 5 }],
      }),
      onlyCounted: many(61),
    }
    const { needs, parts } = ProjectPage.of('tram', crowd, nothingThere, clock)

    expect(Wording.text(needs ?? [])).toBe('35 things need you.')
    expect(parts.map(({ things, more }) => [things.length, Wording.text(more ?? [])])).toEqual([
      [12, '23 more need you.'],
      [1, '5 more can wait.'],
      [12, '8 more.'],
      [12, '8 more are only counted.'],
    ])
  })

  it('say nothing when there are none', () => {
    const { needs, parts } = pageOf()

    expect([needs, parts]).toEqual([null, []])
  })
})

describe('the tables on the page of a project', () => {
  const whole = {
    ...wholeOf({ users: 'repositories' }, { months: [month(0)] }),
    ways: {
      month: november,
      ways: [
        { way: null, repositories: 1203.6, before: 960.4, folders: 2020 },
        { way: 'terminal', repositories: 400, before: null, folders: 12 },
      ],
    },
  } as const satisfies ProjectWhole
  const page = ProjectPage.of('harbour', whole, nothingThere, clock)

  it('is told to an agent beside the repositories of each way in', () => {
    expect(PageText.ofProject(page)).toContain(`## Repositories by way in

|  | November, 2026-11 | October, 2026-10 | Folders, 2026-11 |
| --- | --- | --- | --- |
| All together | about 1,204 | about 960 | about 2,020 |
| terminal | about 400 | not known | about 12 |
`)
  })

  it('leads from each number to its own fact', () => {
    const at = page.tables
      .slice(1)
      .flatMap(({ rows }) =>
        rows.flatMap(({ counts }) =>
          counts.flatMap(([count]) => (count?.is === 'fact' ? [count.at] : [])),
        ),
      )

    expect(at).toEqual(
      [
        ['used', 'used', 'folders'],
        ['used/terminal', 'folders/terminal'],
      ].flat(),
    )
  })
})

describe('what happened, on the page of a project', () => {
  const at = Clock.at(ferry.now, 'UTC')
  const pageWith = (there: Parameters<typeof ferry.thereWith>[0] = {}) =>
    ProjectPage.of('ferry', wholeOf({}), ferry.thereWith(there), at)

  it('is what changed in 7 days, the way to each event and the way to all of it', () => {
    expect(PageText.ofProject(pageWith()))
      .toContain(`## What changed in 7 days, beside the 7 days before

One thing got worse, and one got better.
- worse: The receiver was asleep: 159, was 26, 6.1 times as often, since 2.8.0
  - event: send/fail/asleep
- better: Links opened: 351, was 130, 2.7 times as often, since 21 November
  - event: link/open
- neither: Status ask: 270, was 65, 4.2 times as often, since 24 November
  - event: status/ask
  - more: reflex show ferry/happened
`)
  })

  it('says which kinds of one thing changed, for which there is no page', () => {
    const page = pageWith()
    const events = (page.changed?.events ?? []).map((one) => ({
      ...one,
      at: null,
      madeOf: 'Asleep 120, Lost 39',
    }))
    const changed = page.changed && { ...page.changed, events }

    expect(PageText.ofProject({ ...page, changed })).toContain(
      '6.1 times as often, since 2.8.0. Asleep 120, Lost 39.\n- better',
    )
  })

  it('stands under what went badly in 24 hours, with what came out meanwhile', () => {
    const inOneHour = ferry.hourly(7, ...Array.from({ length: 20 }, () => 0))
    const from = ferry.at('2026-11-25T15:00')
    const textWith = (
      events: readonly EventByDay['event'][],
      versions: HappenedThere['versions'],
    ) =>
      PageText.ofProject(
        ProjectPage.of(
          'ferry',
          wholeOf({}),
          ferry.thereWith({
            daily: events.map((event) => ferry.event(event, inOneHour)),
            versions,
            names: {
              groups: [],
              names: [
                ...ferry.names.names,
                { name: 'Sunk', events: [['ship', 'sunk']], means: 'One sank.', more: 'bad' },
              ],
            },
          }),
          at,
        ),
      )
    expect(
      textWith([ferry.asleep.event, ferry.lost.event], [{ name: '2.9.0', cameOut: from }]),
    ).toContain(
      `## What went badly in 24 hours

- Sends that failed: 14. The receiver was asleep 7, Lost 7. The most between 18:00 and 19:00. A send failed.
- version: 2.9.0, out at 15:00
`,
    )
    expect(textWith([], [])).not.toContain('## What went badly')
    expect(textWith([], [])).toContain('- Nothing went badly in 24 hours.\n')

    const row = {
      name: 'Ships that waited',
      means: 'One waited.',
      count: 9,
      beside: null,
      madeOf: 'For the tide 6, For a pilot 3',
      waited: { longest: 'up to 1 hour', half: 'half of them took 2 minutes or less', timed: null },
      hours: [],
      at: null,
      ask: '2026-11-25/happened/ship/wait',
      stands: null,
      became: 'All of them left.',
      when: 'Between 03:00 and 04:00',
    }
    const held = {
      name: 'Ships that waited',
      longest: 'over 4 hours',
      half: null,
      timed: null,
      before: null,
      whose: null,
    }
    const badly = {
      held,
      rows: [row],
      more: 'Lost: 1',
      heldKnownFrom: null,
      versions: [],
      marks: [],
    }
    const crowded = PageText.ofProject({ ...pageWith(), badly })
    expect(
      PageText.ofProject({ ...pageWith(), badly: { ...badly, rows: [{ ...row, madeOf: null }] } }),
    ).toContain(
      '- Ships that waited: 9, up to 1 hour, half of them took 2 minutes or less. Between 03:00',
    )
    expect(crowded).toContain('\n- Lost: 1\n')
    expect(crowded).toContain(
      'All of them left.\n  - to find out why: reflex why ferry/2026-11-25/happened/ship/wait\n',
    )
    expect(crowded).toContain(
      '\n- the longest wait in 24 hours: Ships that waited, over 4 hours.\n',
    )
    const early = {
      ...badly,
      rows: [{ ...row, waited: null, beside: 'the day before 1,200' }],
      heldKnownFrom:
        'How long anybody waited the day before is not known yet. It is from 27 November on.',
      held: {
        ...held,
        half: 'half of them took 9 minutes or less',
        timed: 1200,
        before: 'the day before up to 1 hour',
        whose: 'agents 7 times, people 2 times',
      },
    }
    const earlier = PageText.ofProject({ ...pageWith(), badly: early })
    expect(earlier).toContain(
      'Ships that waited, over 4 hours, half of them took 9 minutes or less, by 1,200 that were timed, the day before up to 1 hour. Agents 7 times, people 2 times.\n',
    )
    expect(earlier).toContain('- Ships that waited: 9, the day before 1,200. For the tide 6')
    expect(earlier).toContain(
      '\n- How long anybody waited the day before is not known yet. It is from 27 November on.\n',
    )
    expect(crowded).toContain(
      '- Ships that waited: 9, up to 1 hour, half of them took 2 minutes or less. For the tide 6, For a pilot 3. Between 03:00',
    )
  })

  it('says how fast it is, and what is known of the others', () => {
    const door = {
      name: 'A door',
      means: 'Until it is open.',
      now: '140 ms',
      was: '90 ms',
      rating: 'could be better',
      verdict: 'worse',
      place: 0.5,
      bounds: ['100 ms', '400 ms'],
    } as const
    const lift = { ...door, name: 'A lift', was: null, verdict: null }

    expect(textOf({ within: 'in 7 days', first: [door], rest: [lift], says: null })).toContain(
      `## How fast it is, by what three of four stayed within

- A door: 140 ms, could be better. Good up to 100 ms, poor over 400 ms. It got worse, was 90 ms.
- A lift: 140 ms, could be better. Good up to 100 ms, poor over 400 ms.
`,
    )
    expect(
      textOf({ within: 'in 7 days', first: [{ ...door, was: null }], rest: [], says: null }),
    ).not.toContain('got worse')
  })

  it('leaves the visits to what people came for', () => {
    const daily = [
      visit('part', '/notes', 9),
      ...['/notes/cranes/hook', '/notes/a', '/notes/b', '/notes/c', '/notes/d'].map((path, nth) =>
        visit('page', path, 9 - nth),
      ),
      ...Array.from({ length: 9 }, (_, nth) => visit('part', `/part-${nth}`, 8)),
    ]
    const text = PageText.ofProject(pageWith({ daily, since: ferry.today }))

    expect(text).toContain(`## What people came for, by their visits today

- Notes: 9, event visit/part/%2Fnotes
  - Hook (cranes): 9, event visit/page/%2Fnotes%2Fcranes%2Fhook
`)
    expect(text).toContain('\n  - 1 other page\n')
    expect(text).toContain('\n- 2 other parts\n')
    expect(text).not.toMatch(/## What .* do/)
  })

  it('says at the end what cannot be told yet', () => {
    const whole = wholeOf({ users: 'visitors' }, { months: [month(0)] })

    expect(footOf(pageWith({ since: ferry.today, daily: [ferry.sent] })).slice(1)).toEqual([
      'What changed is told once there is enough to compare: from 27 November, 06:00 on.',
      'Nothing went badly in 24 hours.',
      'Who comes back is told once a whole month is over.',
    ])
    expect(
      footOf(ProjectPage.of('ferry', whole, ferry.thereWith({ daily: [ferry.opened] }), at)),
    ).toEqual(['The last message came just now.', 'Nothing went badly in 24 hours.'])

    // It would deny what stands at the top.
    const { news } = answer('ferry', { new: [problem(9)] })
    const broken = wholeOf(news ?? {}, {}, [problem(9)])
    expect(footOf(ProjectPage.of('ferry', broken, ferry.thereWith({}), at))).not.toContain(
      'Nothing went badly in 24 hours.',
    )
  })

  it('stands beside the day before until two weeks can be held against each other', () => {
    const each = Array.from({ length: 48 }, (_, nth) => (nth < 24 ? 1 : 9))
    const { hours } = ferry.hourly(...each)
    const daily = [ferry.event(['send', 'fail', 'asleep'], { ...ferry.course(24, 216), hours })]
    const { changed } = pageWith({ since: ferry.today - 3, daily })

    expect(changed).toMatchObject({ span: 1, within: 'in 24 hours, beside the day before' })
    expect(pageWith().changed).toMatchObject({ span: 7 })
  })

  it('says so when nothing changed, and nothing while nobody can know yet', () => {
    const calm = PageText.ofProject(pageWith({ daily: [ferry.sent, ferry.lost] }))
    const early = pageWith({ since: ferry.today })

    expect(calm).toContain(`## What changed in 7 days, beside the 7 days before

Nothing got worse or better by more than one week differs from the next, so no version stands out.`)
    // What changed stands among all that happens as well, where it began three days ago.
    const lately = pageWith({ since: ferry.today - 2, daily: [ferry.sent] })
    expect(Wording.text(lately.changed?.says ?? [])).toContain('more than one day differs')
    expect(early.changed).toBeNull()
    expect(PageText.ofProject(early)).not.toContain('## What changed')
  })

  it('stands beside what is done there, by whom and in which group', () => {
    const text = PageText.ofProject(pageWith({ since: ferry.today }))

    expect(text).toContain(`## What people and agents do today

- Sending: 793, by person 650, agent 13, pipeline 130
  - Files sent: 793, by person 650, agent 13, pipeline 130
  - The receiver was asleep: 159, by person 159
- Everything else: 621, by person 621
`)
    expect(text).toContain('  - more: reflex show ferry/happened\n')
    const page = pageWith()
    const { doings } = page
    const crowded = doings && {
      ...doings,
      groups: doings.groups.map((group) => ({
        ...group,
        others: 3,
        byFew: 'Without Red.',
        late: ['Red: 1, counted later.'],
        ended: 'How they ended.',
      })),
      others: ['Lights'],
      unused: { names: ['Bells'], others: 2 },
    }
    const other = PageText.ofProject({ ...page, doings: crowded })
    expect(other).toContain('\n  - 3 more\n')
    expect(other).toContain('\n  - Without Red.\n  - How they ended.\n  - Red: 1, counted later.\n')
    const steps = doings && {
      ...doings,
      groups: doings.groups.map((group) => ({ ...group, isInOrder: true, often: '10 of 42' })),
    }
    expect(PageText.ofProject({ ...page, doings: steps })).toContain('\n- Sending: 10 of 42\n')
    expect(other).toContain('\n- as well: Lights\n- never done: Bells and 2 more\n')
    const few = doings && { ...doings, unused: { names: ['Bells'], others: 0 } }
    expect(PageText.ofProject({ ...page, doings: few })).toContain('\n- never done: Bells\n')
  })

  it('has room for six, and none where nothing happened', () => {
    const risen = Array.from({ length: 9 }, (_, nth) =>
      ferry.event(['door', 'open', `${nth}`], ferry.course(10, 60 + nth, 62, 58, 60, 61, 30)),
    )

    expect(pageWith({ daily: risen }).changed?.events).toHaveLength(6)
    expect(pageWith({ daily: [], since: null }).doings).toBeNull()
  })
})

// docs/specs/004-interface-design/parts.md, "The months"
describe('the months of a project', () => {
  it('stand beside each other, the last four of them and the oldest first', () => {
    const chart = chartOf({ months: [0, 1, 2, 3, 4].map((nth) => month(nth)) })

    expect(chart.map(({ name }) => name)).toEqual(['August', 'September', 'October', 'November'])
    expect(chart[3]).toMatchObject({
      by: 1000,
      count: '1,000',
      isApart: true,
      before: 600,
      inARow: 200,
      again: { count: 450, share: '50 %' },
    })
    // Nothing leads to the first of them, though there was one before it.
    expect(chart[0]?.again).toBeNull()
  })

  it('are no chart until there are two, and draw no way back that nobody knows', () => {
    const lengths = [1, 2].map(
      (length) => chartOf({ months: [month(0), month(1)].slice(0, length) }).length,
    )
    const chart = chartOf({ months: [month(0, { cameBack: null }), month(1)] })

    expect(lengths).toEqual([0, 2])
    expect(chart[1]?.again).toBeNull()
  })

  it('are read aloud in a sentence each', () => {
    const alone = { fresh: null, cameBack: null, threeMonths: null }
    const chart = chartOf(
      { months: [month(0), month(1, { threeMonths: null }), month(2, alone)] },
      { users: 'repositories' },
    )

    expect(chart.map(({ says }) => Wording.text(says))).toEqual([
      'In September about 800 repositories came.',
      'In October about 900 repositories came, about 400 of them new.',
      'In November about 1,000 repositories came, about 400 of them new and about 200 for the third month in a row.',
    ])
    expect(chart[0]).toMatchObject({ isApart: false, before: 0, inARow: 0 })
    expect(chart[1]?.again).toEqual({ count: 400, share: '50 %' })
  })

  it('are no chart while there is but one', () => {
    expect(chartOf({ months: [month(0)] })).toEqual([])
  })
})
