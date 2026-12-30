import { Task, type Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { Handover, type Meanwhile } from './handover.ts'
import { say, Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const at = (moment: string) => Date.parse(moment)
const now = at('2026-12-26T08:40:00Z')
const clock = Clock.at(now, 'UTC')

const { text } = Wording

const some = (project: string, count: number) => ({ project, count })

const night: Meanwhile = {
  isSilent: false,
  lastMessage: now - 2000,
  needYou: 4,
  canWait: 0,
  health: say`All is well.`,
  came: 9,
  proven: [some('harbour', 5), some('ferry', 0), some('tram', 1)],
  failed: [some('tram', 1)],
  working: 2,
}

const still = { came: 0, proven: [], failed: [], working: 0 }

const opening = (counts: Partial<Meanwhile>) => {
  const { headline, below } = Handover.opening({ ...night, ...counts }, clock)
  return [text(headline), text(below)]
}

const coloured = (needYou: number) =>
  Handover.opening({ ...night, needYou }, clock).headline.filter(({ is }) => is === 'you')

describe('the first sentence', () => {
  it.each([
    [1, 'One thing needs you.'],
    [2, 'Two things need you.'],
    [12, 'Twelve things need you.'],
    [13, '13 things need you.'],
    [1200, '1,200 things need you.'],
  ])('says how many things need this person: %i', (needYou, told) => {
    expect(opening({ needYou })[0]).toBe(`All is well. ${told}`)
  })

  it('colours the number and its noun, and nothing when nobody is needed', () => {
    expect(coloured(4)).toEqual([{ is: 'you', text: 'Four things' }])
    expect(coloured(0)).toEqual([])
  })

  it('says how the projects are before what needs somebody', () => {
    expect(opening({ health: say`Tram is failing.` })[0]).toBe(
      'Tram is failing. Four things need you.',
    )
    expect(opening({ health: say`Tram is failing.`, needYou: 0 })[0]).toBe(
      'Tram is failing. Nothing needs you.',
    )
  })

  it('counts what can wait apart, for that is no burden of now', () => {
    expect(opening({ canWait: 3 })[0]).toBe('All is well. Four things need you.')
    expect(opening({ needYou: 0, canWait: 3 })[0]).toBe('All is well. Nothing needs you now.')
  })

  it('says that nothing needs anybody, and when the last message came', () => {
    expect(opening({ ...still, needYou: 0 })).toEqual([
      'All is well. Nothing needs you.',
      'No new problem came. No agent works now. The last message came 2 seconds ago.',
    ])
  })

  // pages.md, "In every state": silence may be a fault as well.
  it('says so when no message came for an hour, and not before', () => {
    expect(opening({ lastMessage: now - HOUR + 1 })[0]).toBe('All is well. Four things need you.')
    expect(opening({ lastMessage: now - HOUR })[0]).toBe(
      'No message came for one hour. Four things need you.',
    )
    expect(opening({ ...still, needYou: 0, lastMessage: now - 14.9 * HOUR })).toEqual([
      'No message came for 14 hours. Nothing needs you.',
      'No new problem came. No agent works now.',
    ])
    expect(opening({ needYou: 0, lastMessage: now - HOUR })[1]).not.toContain('last message')
    expect(opening({ needYou: 0, lastMessage: now - 50 * HOUR })[0]).toBe(
      'No message came for two days. Nothing needs you.',
    )
  })

  it('says so when no message ever came', () => {
    expect(opening({ needYou: 0, lastMessage: null })).toEqual([
      'No message came yet.',
      'The first one is counted here as soon as it comes.',
    ])
  })
})

const below = (counts: Partial<Meanwhile>) =>
  Handover.opening({ ...night, ...still, ...counts }, clock).below

describe('the line under it', () => {
  it.each<[string, Partial<Meanwhile>]>([
    [
      'Six repairs held at harbour and tram, and one at tram did not. Agents work on two things now.',
      {},
    ],
    [
      'One repair held at harbour. No new problem came. No agent works now.',
      { ...still, proven: [some('harbour', 1)] },
    ],
    [
      'Two repairs at tram did not hold. No new problem came. No agent works now.',
      { ...still, failed: [some('tram', 2)] },
    ],
    [
      'Three repairs held. No new problem came. No agent works now.',
      { ...still, proven: ['a', 'b', 'c'].map((one) => some(one, 1)) },
    ],
    ['Agents work on one thing now.', { ...still, came: 1, working: 1 }],
    ['No new problem came. No agent works now.', still],
  ])('is the news: %s', (says, meanwhile) => {
    expect(opening(meanwhile)[1]).toBe(says)
  })

  it('leads to what can wait, beside what needs somebody', () => {
    expect(text(below({ canWait: 10 }))).toBe(
      'No new problem came. No agent works now. Ten more can wait.',
    )
    expect(below({ canWait: 10 })).toContainEqual({ is: 'can wait', text: 'Ten more' })
    expect(text(below({ needYou: 0, canWait: 10 }))).not.toContain('can wait')
  })

  it('has a fact behind each of its numbers', () => {
    const news = Handover.opening(night, clock).below

    expect(news.filter(({ is }) => is === 'fact')).toEqual([
      { is: 'fact', text: 'Six repairs', fact: 'proven' },
      { is: 'fact', text: 'one', fact: 'failed' },
    ])
  })
})

describe('what stands beside the things', () => {
  it('says since when the page tells, and who did not answer', () => {
    expect(text(Handover.since(at('2026-12-25T23:10:00Z'), clock))).toBe('Since yesterday, 23:10.')
    expect(text(Handover.silent('harbour'))).toBe(
      'Harbour did not answer, so nothing of it is counted here.',
    )
  })

  it.each([
    ['Decide', 1, '1 more needs you.'],
    ['Decide', 2, '2 more need you.'],
    ['Can wait', 1, '1 more can wait.'],
    ['Can wait', 2, '2 more can wait.'],
    ['Look', 1, '1 more.'],
    ['Look', 1200, '1,200 more.'],
    ['Only counted', 1, '1 more is only counted.'],
    ['Only counted', 2, '2 more are only counted.'],
  ] as const)('says how many more there are: %s, %i', (part, count, told) => {
    expect(text(Handover.more(part, count))).toBe(told)
  })

  it('says at which projects the others are', () => {
    const [harbour, tram, ferry] = [
      { project: 'harbour', count: 1 },
      { project: 'tram', count: 2 },
      { project: 'ferry', count: 1200 },
    ]

    expect(text(Handover.moreAt('Can wait', [harbour]))).toBe('1 more can wait at harbour.')
    expect(text(Handover.moreAt('Look', [harbour, tram, ferry]))).toBe(
      '1,203 more: 1 at harbour, 2 at tram, and 1,200 at ferry.',
    )
    expect(Handover.moreAt('Decide', [harbour])).toContainEqual({
      is: 'project',
      text: 'harbour',
      part: 'Decide',
    })
  })
})

const counted = (errors: number, repositories: number | null, lately = errors) =>
  text(Handover.counted({ errors, repositories, first: at('2026-12-26T03:12:00Z'), lately }, clock))

describe('what was counted of a problem', () => {
  it('says how many errors, where and since when', () => {
    expect(counted(188, 71.3)).toBe('188 errors in about 71 repositories since 03:12.')
    expect(counted(1, 1)).toBe('1 error in about 1 repository since 03:12.')
    expect(counted(9655, null)).toBe('9,655 errors since 03:12.')
  })

  it('says how many of them came in the hours that a chart of it shows, unless all did', () => {
    expect(counted(16, null, 13)).toBe('16 errors since 03:12, 13 of them in the last 24 hours.')
    expect(counted(1, null, 0)).toBe('1 error since 03:12.')
    expect(counted(16, null, 0)).toBe('16 errors since 03:12, none of them in the last 24 hours.')
  })

  it('never says that there are no repositories', () => {
    expect(counted(2, 0.2)).toBe('2 errors in about 1 repository since 03:12.')
  })
})

const waits = (errors: number, during: number, silentFor = 0) =>
  text(Handover.withoutYou({ waitsFor: 'a go', errors, during, silentFor }))

describe('what happens without this person', () => {
  it('says what waiting for a go costs, in the unit that gives a whole number', () => {
    expect(waits(188, 5.5 * HOUR)).toBe('It stays broken, and about 34 more errors come an hour.')
    expect(waits(24, 24 * HOUR)).toBe('It stays broken, and about 1 more error comes an hour.')
    expect(waits(23, 24 * HOUR)).toBe('It stays broken, and about 23 more errors come a day.')
    expect(waits(6, 7 * 24 * HOUR)).toBe('It stays broken, and about 6 more errors come a week.')
    expect(waits(1, 30 * 24 * HOUR)).toBe('It stays broken, and about 1 more error comes a month.')
  })

  it('says that it waits when hardly any more come', () => {
    expect(waits(0, HOUR)).toBe('It stays broken.')
    expect(waits(1, 90 * 24 * HOUR)).toBe('It stays broken.')
  })

  it('says for how long none came, once chance hardly explains that', () => {
    expect(waits(10, 2.7 * HOUR, 2.1 * HOUR)).toBe('Nobody repairs it, and none came for 2 hours.')
    expect(waits(60, 24 * HOUR, 1.5 * HOUR)).toBe('Nobody repairs it, and none came for 1½ hours.')
    expect(waits(40, 30 * 24 * HOUR, 20 * 24 * HOUR)).toBe(
      'Nobody repairs it, and none came for 20 days.',
    )
    expect(waits(3, 24 * HOUR, 6 * HOUR)).toBe(
      'It stays broken, and about 3 more errors come a day.',
    )
  })

  it('says no rate of what came back from a silence as long as this one', () => {
    const [silentFor, pause] = [3 * HOUR, 14 * HOUR]
    const inBursts = { errors: 17, during: 21 * HOUR, silentFor, pause }
    const says = (waitsFor: 'a go' | 'nothing') =>
      text(Handover.withoutYou({ waitsFor, ...inBursts }))

    expect(says('a go')).toBe('It stays broken.')
    expect(says('nothing')).toBe('It is only counted.')
  })

  it('says of one that is only counted whether it goes on', () => {
    const chosen = { waitsFor: 'nothing', errors: 10, during: 24 * HOUR } as const

    expect(text(Handover.withoutYou({ ...chosen, silentFor: 0 }))).toBe(
      'It is only counted, and about 10 more errors come a day.',
    )
    expect(text(Handover.withoutYou({ ...chosen, silentFor: 20 * HOUR }))).toBe(
      'It is only counted, and none came for 20 hours.',
    )
  })

  it('says who waits for an answer', () => {
    expect(text(Handover.withoutYou({ waitsFor: 'an answer' }))).toBe('The agent stands still.')
    expect(text(Handover.withoutYou({ waitsFor: 'trust' }))).toBe('The next one waits for you.')
  })
})

const stands = (standing: Parameters<typeof Handover.repair>[0]) =>
  text(Handover.repair(standing, clock))

describe('where a repair stands', () => {
  it('is named, until its version runs', () => {
    expect(stands({ state: 'repaired', place: 'browser', version: '1.0.4' })).toBe(
      'The repair is out, and nobody visited since.',
    )
  })

  it('is being proven, and says when that is done', () => {
    const proving = {
      state: 'being proven',
      place: 'machine',
      version: '1.0.4',
      runs: 1200,
    } as const

    expect(stands({ ...proving, provenAt: now + 6 * HOUR })).toBe(
      'The repair holds so far: no error came in 1,200 runs. It is proven about 14:40, if none comes.',
    )
    expect(stands({ ...proving, runs: 1, provenAt: now + 24 * HOUR })).toBe(
      'The repair holds so far: no error came in 1 run. It is proven tomorrow, if none comes.',
    )
    expect(stands({ ...proving, provenAt: now + 366 * 24 * HOUR })).toBe(
      'The repair holds so far: no error came in 1,200 runs. As things go now, it is proven in more than a year.',
    )
    expect(stands({ ...proving, provenAt: null, isUnforeseen: true })).toBe(
      'The repair holds so far: no error came in 1,200 runs. It came too seldom before to say when it is proven.',
    )
    expect(stands({ ...proving, provenAt: null })).toBe(
      'The repair holds so far: no error came in 1,200 runs. It came only once before, so no count can prove it. If it comes back, you are asked again.',
    )
  })

  it('is proven by the errors that did not come', () => {
    expect(stands({ state: 'proven', version: '1.0.4', expected: 31.2 })).toBe(
      '31 errors were expected after 1.0.4, and none came.',
    )
  })

  it('names no commit, for the table of versions has it', () => {
    const version = '7c5882a'

    expect(stands({ state: 'proven', version, expected: 31.2 })).toBe(
      '31 errors were expected after its repair, and none came.',
    )
    expect(stands({ state: 'back', version, came: 6, expected: 6.4 })).toBe(
      'The repair did not hold: 6 errors came after it, where 6 were expected without it.',
    )
  })

  it('did not hold, beside what was expected without it', () => {
    const back = { state: 'back', version: '1.0.4' } as const

    expect(stands({ ...back, came: 6, expected: 6.4 })).toBe(
      'The repair in 1.0.4 did not hold: 6 errors came after it, where 6 were expected without it.',
    )
    expect(stands({ ...back, came: 1, expected: 1 })).toBe(
      'The repair in 1.0.4 did not hold: 1 error came after it, where 1 was expected without it.',
    )
    expect(stands({ ...back, came: 1, expected: 0.3 })).toBe(
      'The repair in 1.0.4 did not hold: 1 error came after it, sooner than expected without it.',
    )
  })
})

const question = { words: 'Wait?', choices: ['Yes', 'No'], pick: 0 }

/** What is said of a task after these acts, each so many minutes ago. */
const said = (...acts: [minutesAgo: number, act: Act][]) => {
  let task = Task.put('repair', now - 600 * MINUTE)
  for (const [minutesAgo, act] of acts) {
    const outcome = Task.after(task, act, now - minutesAgo * MINUTE)
    if ('refused' in outcome) throw new Error(outcome.refused)
    task = outcome.task
  }
  return text(Handover.inHand(task, clock))
}

describe('work in hand', () => {
  it('says for how long the agent has it', () => {
    expect(said([30, { does: 'take', agent: 'Ada' }], [9, { does: 'alive', agent: 'Ada' }])).toBe(
      'An agent has worked on it for 30 minutes.',
    )
  })

  it('says so when it gave no sign for an hour, and not before', () => {
    expect(said([10, { does: 'take', agent: 'Ada' }])).toBe(
      'An agent has worked on it for 10 minutes.',
    )
    expect(said([180, { does: 'take', agent: 'Ada' }])).toBe(
      'An agent has it, and gave no sign for 3 hours.',
    )
  })

  it('asks no sign of an agent that waits for a person, or that only just may go on', () => {
    const asked: [number, Act][] = [
      [90, { does: 'take', agent: 'Ada' }],
      [80, { does: 'ask', agent: 'Ada', question }],
    ]

    expect(said(...asked)).toBe('An agent has it, and waits for an answer.')
    expect(said(...asked, [5, { does: 'choose', choice: 0 }])).toBe(
      'An agent has it, and got an answer 5 minutes ago.',
    )
    expect(
      said(...asked, [5, { does: 'choose', choice: 0 }], [2, { does: 'alive', agent: 'Ada' }]),
    ).toBe('An agent has worked on it for 1½ hours.')
    expect(said(...asked, [70, { does: 'choose', choice: 0 }])).toBe(
      'An agent has it, and gave no sign for 1 hour.',
    )
  })

  it('says that nobody has it', () => {
    expect(said()).toBe('It waits for an agent.')
  })
})

describe('a kind of repair that held', () => {
  it('asks whether the next may go by itself', () => {
    expect(text(Handover.trust(5))).toBe(
      'Five repairs of one kind held. May the next go without you?',
    )
    expect(text(Handover.trust(13))).toBe(
      '13 repairs of one kind held. May the next go without you?',
    )
  })
})

/** What is more than plain words in a sentence, and what it is. */
const marks = (wording: Wording) =>
  wording.flatMap((part) => {
    if (part.is === 'words') return []
    return part.is === 'fact' ? [[part.fact, part.text]] : [[part.is, part.text]]
  })

describe('what can be pressed or copied', () => {
  it('says of each number what it counts', () => {
    const first = now - HOUR

    expect(
      marks(Handover.counted({ errors: 188, repositories: 71, first, lately: 188 }, clock)),
    ).toEqual([
      ['errors', '188 errors'],
      ['repositories', 'about 71 repositories'],
    ])
    expect(
      marks(Handover.withoutYou({ waitsFor: 'a go', errors: 34, during: HOUR, silentFor: 0 })),
    ).toEqual([['rate', 'about 34 more errors']])
    expect(marks(Handover.trust(5))).toEqual([['held', 'Five repairs']])
  })

  it('says so of a repair as well', () => {
    const proving = {
      state: 'being proven',
      place: 'machine',
      version: '1.0.4',
      runs: 9,
      provenAt: null,
    } as const
    const back = { state: 'back', version: '1.0.4', came: 6, expected: 5 } as const

    expect(marks(Handover.repair(proving, clock))).toEqual([['runs', '9 runs']])
    expect(
      marks(Handover.repair({ state: 'proven', version: '1.0.4', expected: 31 }, clock)),
    ).toEqual([
      ['expected', '31 errors'],
      ['version', '1.0.4'],
    ])
    expect(marks(Handover.repair(back, clock))).toEqual([
      ['version', '1.0.4'],
      ['after-repair', '6 errors'],
      ['expected', '5'],
    ])
  })
})

describe('every sentence', () => {
  const counts = [0, 1, 2, 13]
  const all = counts.flatMap((came) =>
    counts.flatMap((proven) =>
      counts.map((failed) => ({
        came,
        proven: [some('harbour', proven)],
        failed: [some('tram', failed)],
      })),
    ),
  )
  const told = all.map((each) => Handover.opening({ ...night, ...each }, clock).below)

  it('has one and many right', () => {
    const wrong =
      /\b(?:1|one) (?:new problems|repairs)\b|\b(?:0|2|two|13) (?:new problem|repair)\b/i

    expect(told.map(text).filter((sentence) => wrong.test(sentence))).toEqual([])
  })

  // agent-native.md, 6: "It holds when no number is the end of the road."
  it('has no number that is not a fact, but for a time', () => {
    const plain = told.flatMap((sentence) =>
      sentence.filter(({ is }) => is === 'words').map((part) => part.text.replace('9½ hours', '')),
    )

    expect(plain.filter((words) => /\d/.test(words))).toEqual([])
  })
})
