import type { AccountWhole } from '@reflex/accounts'
import { describe, expect, it } from 'vitest'
import { AccountPage, type UsesOf } from './account-page.ts'
import { EndedAccount } from './ended-account.ts'
import { clock, now } from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const DAY = 86_400_000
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
    expect(PageText.ofAccount(pageOf())).toBe(`# No project in mona yet.

An agent sets up the first one, with a key and a few words of yours.

## To begin a project

${BEGINS}

## Keys

- For agents and releases: There is none yet. They call it REFLEX_KEY.
- For sites: There is none yet. With it a site passes on all that its visitors tell, and reads nothing.

## People

- mona: In it since 16 November.

## Who listens

Nobody: Nobody hears of a new task, so it waits until an agent looks.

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
          makers: { since: now, olderUntil: now + DAY },
          sites: { since: now - 3 * DAY, olderUntil: null },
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

    expect(PageText.ofAccount(page)).toBe(`# Four projects in mona.

Two people in it. The last message came 2 minutes ago.

- mona/harbour: The last message came 2 minutes ago. About 850,000 messages in December. That is most of what it may tell. After that the rest is refused.
- mona/buoy: The last message came 3 minutes ago. 402 messages in December.
- mona/tram: No message came yet.
- mona/ferry: mona/ferry did not answer, so it may have more.

It may have 20 projects, and each may tell 1,000,000 messages a month.
All that is kept of a project is at /mona/<name>/kept.json.

## To begin a project

${BEGINS}

## Keys

- For agents and releases: It is from 08:40. An older one still opens too, until tomorrow. They call it REFLEX_KEY.
- For sites: It is from 23 December. With it a site passes on all that its visitors tell, and reads nothing.

## People

- mona: In it since 16 November.
- hubot: In it since 08:39.
- octocat: In it from their next sign-in, until about 9 January 2027.

## Who listens

https://relay.example/: It hears of each new task at once.

## To set up agents

${AGENTS}

## Ended

- mona/raft: It was ended, and is gone for good about 25 January 2027.
`)
    expect(page.people.map(({ isReader }) => isReader)).toEqual([true, false])
  })

  it('says so when none of its projects ever told anything', () => {
    const page = pageOf({}, [using('mona/harbour', null, 0)])

    expect(Wording.text(page.says)).toBe('One project in mona.')
    expect(Wording.text(page.below)).toBe('One person in it. No message came yet.')
  })
})
