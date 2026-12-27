import { describe, expect, it } from 'vitest'
import { FirstPage } from './first-page.ts'
import { answer, asked, askedWhys, clock, problem, since, why } from './night.ts'
import { PageText } from './page-text.ts'
import { Why } from './why.ts'
import { Wording } from './wording.ts'

const month = 2026 * 12 + 10

// docs/specs/004-interface-design/parts.md, "A why"
describe('a why', () => {
  it.each([
    [{ problem: 51, name: 'errors' }, 188, 'Why 188 errors?'],
    [{ problem: 51, name: 'versions' }, 3, 'Why from 3 versions?'],
    [{ problem: 51, name: 'rate' }, 1 / 3_600_000, 'Why about 1 more error an hour?'],
    [{ problem: 51, name: 'runs' }, 9, 'Why no error in 9 runs?'],
    [{ problem: 51, name: 'expected' }, 31.2, 'Why were 31 errors expected?'],
    [{ problem: 51, name: 'expected' }, 1.2, 'Why was 1 error expected?'],
    [{ problem: 51, name: 'after-repair' }, 6, 'Why 6 errors after the repair?'],
    [{ month, name: 'used' }, 9655, 'Why about 9,655 repositories in November?'],
    [{ month, name: 'came-back' }, 0.95, 'Why did 95 % come back in November?'],
    [
      { week: 2969, name: 'new' },
      9,
      'Why about 9 repositories for the first time in the week of 23 November?',
    ],
    [{ day: 20_787, name: 'used' }, 9, 'Why about 9 repositories on 30 November?'],
    [
      { month, name: 'used', way: 'terminal' },
      9,
      'Why about 9 repositories by terminal in November?',
    ],
    [{ month, name: 'folders' }, 1.2, 'Why about 1 folder in November?'],
    [
      { month, name: 'happened', event: ['build', 'end', 'badly'] },
      30,
      'Why did "build end badly" happen 30 times in November?',
    ],
    [{ day: 20_787 - 366, name: 'used' }, 9, 'Why about 9 repositories on 29 November 2025?'],
    [
      { month, name: 'three-months' },
      8612,
      'Why about 8,612 repositories for the third month in a row in November?',
    ],
  ] as const)('asks at %j with the number that stood there', (fact, value, words) => {
    const wording = Why.asks(why(fact, value), 'repositories', clock)

    expect(Wording.text(wording)).toBe(words)
    expect(wording).toContainEqual(expect.objectContaining({ is: 'fact', fact: fact.name }))
  })
})

describe('whys on the first page', () => {
  it('stand under Decide when an agent asks, and else under Look, the answers first', () => {
    const page = PageText.of(FirstPage.of([asked], since, clock))

    expect(page).toContain(`# One thing needs you. The rest went on without you.`)
    expect(page).toContain(`## Decide

- harbour/2026-11/came-back: Why did 95 % come back in November?
  - said: "Do the runs of a fork count?" by finder-1, 07:40
  - without you: The agent stands still.
  - choices: Yes | No (its own pick) | later

## Look

- harbour/51/versions, said: Why from 3 versions?
  - about: Downloads run out of disk while they unpack.
  - said: "The cache grew by 2 GB in 1.0.3. It is never emptied." by finder-1, 07:40
- harbour/51/rate, in hand: Why about 34 more errors an hour?
  - about: Downloads run out of disk while they unpack.
  - stands: An agent has it, and gave no sign for 1 hour.
  - choices: undo
- harbour/51/errors, waiting: Why 66 errors?
  - about: Downloads run out of disk while they unpack.
  - stands: It waits for an agent.
  - choices: undo
- harbour/51/runs, waiting: Why no error in 9 runs?
  - about: Downloads run out of disk while they unpack.
  - stands: An agent gave it back, so it waits for the next one.
  - said: "I may not read the logs." by finder-1, 07:40
  - choices: undo
`)
  })

  it('come after the problems that need somebody, and are counted with them', () => {
    const news = [problem(1), problem(2), problem(3), problem(4)]
    const both = answer('harbour', { new: news }, { whys: askedWhys })
    const { headline, parts } = FirstPage.of([both], since, clock)

    expect(Wording.text(headline)).toBe('Five things need you. The rest went on without you.')
    expect(parts[0]?.things.map(({ number }) => number)).toEqual([1, 2, 3, 4])
    expect(Wording.text(parts[0]?.more ?? [])).toBe('1 more needs you at harbour.')
  })
})
