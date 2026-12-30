import type { AccountWhole, KeyKept } from '@reflex/accounts'
import { describe, expect, it } from 'vitest'
import { AccountPage, type UsesOf } from './account-page.ts'
import { Clock } from './clock.ts'
import { EndedAccount } from './ended-account.ts'
import { clock, now } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const mona = { number: 583231, name: 'mona', since: now - 40 * DAY }

const empty: AccountWhole = {
  name: 'mona',
  formerly: [],
  gone: null,
  most: { projects: 20, messages: 1_000_000 },
  projects: [],
  people: [mona],
  expected: [],
  keys: { makers: null, sites: null },
  listener: null,
}

/** What a project uses that told so many messages, the last one at this moment. */
const using = (project: string, lastMessage: number | null, came = 402): UsesOf => ({
  project,
  uses: { lastMessage, messages: { month: 2026 * 12 + 11, came, refused: 0, nearest: came } },
})

const pageOf = (whole: Partial<AccountWhole> = {}, told: readonly UsesOf[] = []) =>
  AccountPage.of({ ...empty, ...whole }, told, {
    origin: 'https://reflex.example',
    reader: mona.number,
    clock,
  })

const headOf = (...told: readonly UsesOf[]) => {
  const { says, below } = pageOf({}, told)
  return [Wording.text(says), Wording.text(below)]
}

const replacing = (...uses: KeyKept['uses']) =>
  pageOf({
    keys: { sites: null, makers: { since: 1, olderUntil: null, uses, olderUses: [] } },
  }).keys[0]?.replacing.map(Wording.text)[1]

const STEPS = {
  first: `- now: Make a key. Your agent shows it to get in here. You see it once.
- later: Paste some words to your agent. It sets up Reflex in the repository of your project.
- later: Use your project once. Its first message shows here by itself.`,
  next: `- done: The key is made. Your agent asks you for it.
- now: Paste these words to your agent. Do it in the repository of your project. The agent sets up what needs no choice, and asks you what else to count.
- later: Use your project once. Its first message shows here by itself.`,
}

const BEGINS = `Set up Reflex for the project in this repository, by these steps:
https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-telemetry.md

Its address at Reflex: https://reflex.example/mona/<name>
That name is short and plain, such as harbour.
REFLEX_URL: https://reflex.example
REFLEX_KEY: the key of mona for agents and releases. Ask me for it once you need it, and write it in no file here.`

const AGENTS = `Set up agents that do the tasks of mona at Reflex, by these steps:
https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-agents.md

REFLEX_URL: https://reflex.example
REFLEX_KEY: the key of mona for agents and releases. Ask me for it once you need it, and write it in no file of a repository.`

// docs/specs/014-accounts/accounts.md, "When it ends"
describe('the page of an account that was ended', () => {
  it('says until when it can be taken back', () => {
    expect(PageText.ofEnded(EndedAccount.of(empty, now + DAY, clock))).toBe(`# mona was ended.

It takes no message any more, and is gone for good tomorrow. Until then whoever is in it can take it back, with all that is in it.
`)
  })
})

// docs/specs/014-accounts/accounts.md, "Its page"
describe('the page of an account', () => {
  it('begins with a key and words for an agent where there is no project', () => {
    expect(PageText.ofAccount(pageOf())).toBe(`# Your first project is three steps away.

A key, an agent that does the work, and a first message. You write no code.

## To begin a project

${STEPS.first}

${BEGINS}

## Who and what gets in

- mona: You, since 16 November.
- The key for agents and releases: There is none yet. It reads everything, says what projects may tell, and takes tasks. It goes into REFLEX_KEY, where your agents and your releases run.
- The key for sites: There is none yet. It sends what the visitors of your sites meet, and reads nothing. It goes into REFLEX_KEY of the server that hands on what your site tells.

## What starts an agent

Nothing: Nobody is told. A task waits until an agent looks.

## To set up agents

${AGENTS}
`)
  })

  it('tells of each project, each key, everybody in it and who listens', () => {
    const page = pageOf(
      {
        people: [mona, { number: 480938, name: 'hubot', since: now - 60_000 }],
        expected: [{ name: 'octocat', until: now + 14 * DAY }],
        keys: {
          makers: {
            since: now - 60_000,
            olderUntil: now + DAY,
            uses: [
              { project: 'harbour', at: now },
              { project: null, at: now - 1 },
              { project: 'tram', at: now - 2 },
            ],
            olderUses: [
              { project: 'buoy', at: now - 2 * HOUR },
              { project: 'harbour', at: now - DAY },
            ],
          },
          sites: { since: now - 3 * DAY, olderUntil: null, uses: [], olderUses: [] },
        },
        listener: 'https://relay.example/',
        projects: [
          { name: 'harbour', object: 'a', since: now, gone: null },
          { name: 'raft', object: 'b', since: now, gone: now + 30 * DAY },
        ],
      },
      [
        using('mona/harbour', now - 120_000, 850_000),
        using('mona/buoy', now - 180_000),
        using('mona/tram', null, 0),
        { project: 'mona/ferry', uses: null },
      ],
    )

    expect(PageText.ofAccount(page)).toBe(`# mona/harbour may run out of messages.

As it goes now, it told all that it may about 30 December. Then the rest is refused until the next month begins.

## Messages in December

- mona/harbour: 85 % of what it may tell. About 850,000 of 1,000,000 messages. The last message came 2 minutes ago. That is most of what it may tell. After that the rest is refused.
- mona/buoy: under 1 % of what it may tell. 402 of 1,000,000 messages. The last message came 3 minutes ago.
- mona/tram: 0 % of what it may tell. It waits for its first message.
- mona/ferry: mona/ferry did not answer, so it may have more.

4 of 20 projects.
All that is kept of a project is at /mona/<name>/kept.json.

## To begin a project

${STEPS.next}

${BEGINS}

## Who and what gets in

- mona: You, since 16 November.
- hubot: Since 08:39.
- octocat: Not here yet. They get in by signing in, until about 9 January 2027.
- The key for agents and releases: Last used in the last hour. It is from 08:39. It reads everything, says what projects may tell, and takes tasks. It goes into REFLEX_KEY, where your agents and your releases run.
  - mona/harbour: in the last hour
  - the list of tasks: in the last hour
  - mona/tram: in the last hour
  - The old one still opens, until tomorrow. Not everything has the new one yet:
  - mona/buoy used the old one 2 hours ago, and has no new one yet
- The key for sites: Not used yet. It is from 23 December. It sends what the visitors of your sites meet, and reads nothing. It goes into REFLEX_KEY of the server that hands on what your site tells.

## What starts an agent

https://relay.example/: It is told at once, and starts an agent.

## To set up agents

${AGENTS}

## Deleted

- mona/raft: Deleted, and gone for good about 25 January 2027.
`)
    expect(page.people.map(({ isReader }) => isReader)).toEqual([true, false])
  })

  it('says first what it waits for, until the first project told something', () => {
    const projects = [{ name: 'harbour', object: 'a', since: now - HOUR, gone: null }]
    const makers = { since: now - DAY, olderUntil: null, uses: [], olderUses: [] }
    const its = { projects, keys: { makers, sites: null } }
    const textWith = (lastMessage: number | null) =>
      PageText.ofAccount(pageOf(its, [using('mona/harbour', lastMessage, 0)]))

    expect(textWith(null)).toMatch(/^# mona\/harbour is set up\. Now use it once\.\n/)
    expect(textWith(null)).toContain('\n\n## When no message comes\n\nReflex was set up')
    expect(textWith(now)).toMatch(/^# The first message of mona\/harbour came\.\n/)
  })

  it('says first whether anything runs out', () => {
    expect(headOf(using('mona/harbour', now, 20_000))).toEqual([
      'mona/harbour has room.',
      'It told 2 % of the messages that it may in December. Reflex costs nothing.',
    ])
    expect(headOf(using('mona/tram', now, 3), using('mona/harbour', now, 20_000))).toEqual([
      'Both projects of mona have room.',
      'The fullest is mona/harbour, with 2 % of the messages that it may tell in December. Reflex costs nothing.',
    ])
    expect(headOf(...['a', 'b', 'c'].map((one) => using(one, now)))[0]).toBe(
      'All three projects of mona have room.',
    )
    expect(headOf(using('mona/harbour', now, 1_000_000))).toEqual([
      'mona/harbour told all that it may in December.',
      'The rest is refused until the next month begins. Reflex costs nothing.',
    ])
  })

  it('foresees nothing in the first days of a month, and names the one that is full first', () => {
    const early = Clock.at(Date.parse('2026-12-02T12:00:00Z'), 'UTC')
    const told = [using('mona/tram', now, 830_000), using('mona/harbour', now, 900_000)]
    const page = AccountPage.of(empty, told, {
      origin: 'https://reflex.example',
      reader: null,
      clock: early,
    })

    expect(Wording.text(page.says)).toBe('Both projects of mona have room.')
    expect(headOf(...told)[0]).toBe('mona/harbour may run out of messages.')
  })

  it('says what has to get the new key before the old one is closed', () => {
    const olderOf = (uses: KeyKept['uses'], olderUses: KeyKept['uses']) => {
      const makers = { since: now - 60_000, olderUntil: now + DAY, uses, olderUses }
      const older = pageOf({ keys: { makers, sites: null } }).keys[0]?.older
      return [
        Wording.text(older?.says ?? []).replace(/^.*?tomorrow\. /, ''),
        older?.still.map(({ project }) => project),
        older?.moved.map(({ project }) => project),
      ]
    }
    const [before, after] = [
      { project: 'harbour', at: now - DAY },
      { project: 'harbour', at: now },
    ]

    expect(olderOf([], [])).toEqual(['Nothing used it lately.', [], []])
    expect(olderOf([after], [before])).toEqual([
      'All that used it have the new one, so you can close it.',
      [],
      ['mona/harbour'],
    ])
    expect(olderOf([before], [after])).toEqual([
      'Not everything has the new one yet:',
      ['mona/harbour'],
      [],
    ])
  })

  it('says where the old key is, before a new one takes its place', () => {
    expect(replacing()).toBe('Put it wherever the old one is.')
    expect(replacing(...['a', 'b', 'c'].map((project) => ({ project, at: now })))).toBe(
      'Put it wherever the old one is: mona/a, mona/b and mona/c used it.',
    )
  })
})
