import type { KnownSentence } from '@reflex/problems'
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

const night: Meanwhile = {
  since: at('2026-12-25T23:10:00Z'),
  isSilent: false,
  lastMessage: now - 2000,
  needYou: 4,
  health: say`All is well.`,
  came: 9,
  proven: 6,
  failed: 1,
}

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

  it('says that nothing needs anybody, and when the last message came', () => {
    expect(opening({ needYou: 0 })).toEqual([
      'All is well. Nothing needs you.',
      'In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold. The last message came 2 seconds ago.',
    ])
  })

  // pages.md, "In every state": silence may be a fault as well.
  it('says so when no message came for an hour, and not before', () => {
    expect(opening({ lastMessage: now - HOUR + 1 })[0]).toBe('All is well. Four things need you.')
    expect(opening({ lastMessage: now - HOUR })[0]).toBe(
      'No message came for one hour. Four things need you.',
    )
    expect(opening({ needYou: 0, lastMessage: now - 14.9 * HOUR })).toEqual([
      'No message came for 14 hours. Nothing needs you.',
      'In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold.',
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

const line = (came: number, proven: number, failed: number) => opening({ came, proven, failed })[1]

describe('the line under it', () => {
  it('counts what came, what was proven and what did not hold', () => {
    expect(line(9, 6, 1)).toBe(
      'In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold.',
    )
    expect(line(1, 1, 2)).toBe(
      'In 9½ hours 1 problem came, 1 repair was proven, and 2 did not hold.',
    )
  })

  it('leaves out what did not happen', () => {
    expect(line(9, 0, 0)).toBe('In 9½ hours 9 problems came.')
    expect(line(0, 6, 0)).toBe('In 9½ hours 6 repairs were proven.')
    expect(line(9, 6, 0)).toBe('In 9½ hours 9 problems came, and 6 repairs were proven.')
    expect(line(9, 0, 1)).toBe('In 9½ hours 9 problems came, and 1 repair did not hold.')
    expect(line(0, 0, 2)).toBe('In 9½ hours 2 repairs did not hold.')
    expect(line(0, 0, 0)).toBe('In 9½ hours no problem came.')
  })

  it('has a fact behind each of its numbers', () => {
    const { below } = Handover.opening(night, clock)

    expect(below.filter(({ is }) => is === 'fact')).toEqual([
      { is: 'fact', text: '9 problems', fact: 'came' },
      { is: 'fact', text: '6 repairs', fact: 'proven' },
      { is: 'fact', text: '1', fact: 'failed' },
    ])
  })
})

describe('what stands beside the things', () => {
  it('says since when the page tells, and who did not answer', () => {
    expect(text(Handover.since(night.since, clock))).toBe('Since yesterday, 23:10.')
    expect(text(Handover.silent('harbour'))).toBe(
      'Harbour did not answer, so nothing of it is counted here.',
    )
  })

  it.each([
    ['Decide', 1, '1 more needs you.'],
    ['Decide', 2, '2 more need you.'],
    ['Check', 1, '1 more needs you.'],
    ['Check', 2, '2 more need you.'],
    ['Look', 1, '1 more goes on without you.'],
    ['Look', 1200, '1,200 more go on without you.'],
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

    expect(text(Handover.moreAt('Check', [harbour]))).toBe('1 more needs you at harbour.')
    expect(text(Handover.moreAt('Look', [harbour, tram, ferry]))).toBe(
      '1,203 more go on without you: 1 at harbour, 2 at tram, and 1,200 at ferry.',
    )
    expect(Handover.moreAt('Decide', [harbour])).toContainEqual({
      is: 'project',
      text: 'harbour',
      part: 'Decide',
    })
  })
})

describe('the heading of a problem', () => {
  const words = "can't load [file]"

  it('is what its sentence means, or else its known words', () => {
    const sentence: KnownSentence = { words, owner: 'project', means: 'Pictures are gone.' }

    expect(text(Handover.heading({ sentence, file: null, step: 'Show' }))).toBe(
      'Pictures are gone.',
    )
    expect(
      text(Handover.heading({ sentence: { words, owner: 'project' }, file: null, step: 'Show' })),
    ).toBe(words)
  })

  it('names the file of the makers in which an unknown error arose, where that is known', () => {
    const heading = Handover.heading({ sentence: null, file: 'src/board.ts', step: '/timetable' })

    expect(text(heading)).toBe('An unknown error in src/board.ts, in the step "/timetable".')
    expect(heading[1]).toEqual({ is: 'version', text: 'src/board.ts' })
  })

  it('names the step of an unknown error, for that is all there is', () => {
    expect(text(Handover.heading({ sentence: null, file: null, step: 'Pull the image' }))).toBe(
      'An unknown error in the step "Pull the image".',
    )
  })
})

const counted = (errors: number, repositories: number | null, ...versions: string[]) =>
  text(
    Handover.counted({ errors, repositories, first: at('2026-12-26T03:12:00Z'), versions }, clock),
  )

describe('what was counted of a problem', () => {
  it('says how many errors, where, since when and from which version', () => {
    expect(counted(188, 71.3, '1.0.4')).toBe(
      '188 errors in about 71 repositories since 03:12, all from 1.0.4.',
    )
    expect(counted(1, 1, '1.0.4')).toBe('1 error in about 1 repository since 03:12, from 1.0.4.')
    expect(counted(9655, null, '1.0.4')).toBe('9,655 errors since 03:12, all from 1.0.4.')
  })

  it('names two versions, and counts more', () => {
    expect(counted(8, null, '1.0.3', '1.0.4')).toBe('8 errors since 03:12, from 1.0.3 and 1.0.4.')
    expect(counted(8, null, '1.0.2', '1.0.3', '1.0.4')).toBe(
      '8 errors since 03:12, from 3 versions.',
    )
  })

  it('says nothing of versions that nobody told', () => {
    expect(counted(8, null)).toBe('8 errors since 03:12.')
  })

  it('never says that there are no repositories', () => {
    expect(counted(2, 0.2, '1.0.4')).toBe(
      '2 errors in about 1 repository since 03:12, all from 1.0.4.',
    )
  })
})

const waits = (errors: number, during: number, silentFor = 0) =>
  text(Handover.withoutYou({ waitsFor: 'a go', errors, during, silentFor }))

describe('what happens without this person', () => {
  it('says what waiting for a go costs, in the unit that gives a whole number', () => {
    expect(waits(188, 5.5 * HOUR)).toBe('It waits, and about 34 more errors come an hour.')
    expect(waits(24, 24 * HOUR)).toBe('It waits, and about 1 more error comes an hour.')
    expect(waits(23, 24 * HOUR)).toBe('It waits, and about 23 more errors come a day.')
    expect(waits(6, 7 * 24 * HOUR)).toBe('It waits, and about 6 more errors come a week.')
    expect(waits(1, 30 * 24 * HOUR)).toBe('It waits, and about 1 more error comes a month.')
  })

  it('says that it waits when hardly any more come', () => {
    expect(waits(0, HOUR)).toBe('It waits.')
    expect(waits(1, 90 * 24 * HOUR)).toBe('It waits.')
  })

  it('says for how long none came, once chance hardly explains that', () => {
    expect(waits(10, 2.7 * HOUR, 2.1 * HOUR)).toBe('It waits, and none came for 2 hours.')
    expect(waits(60, 24 * HOUR, 1.5 * HOUR)).toBe('It waits, and none came for 1½ hours.')
    expect(waits(40, 30 * 24 * HOUR, 20 * 24 * HOUR)).toBe('It waits, and none came for 20 days.')
    expect(waits(3, 24 * HOUR, 6 * HOUR)).toBe('It waits, and about 3 more errors come a day.')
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
    expect(stands({ state: 'repaired', version: '1.0.4' })).toBe(
      'The repair is in 1.0.4, which did not run yet.',
    )
  })

  it('is being proven, and says when that is done', () => {
    const proving = { state: 'being proven', version: '1.0.4', runs: 1200 } as const

    expect(stands({ ...proving, provenAt: now + 6 * HOUR })).toBe(
      'No error came in 1,200 runs of 1.0.4. It is proven about 14:40, if none comes.',
    )
    expect(stands({ ...proving, runs: 1, provenAt: now + 24 * HOUR })).toBe(
      'No error came in 1 run of 1.0.4. It is proven tomorrow, if none comes.',
    )
    expect(stands({ ...proving, provenAt: now + 366 * 24 * HOUR })).toBe(
      'No error came in 1,200 runs of 1.0.4. As things go now, it is proven in more than a year.',
    )
    expect(stands({ ...proving, provenAt: null })).toBe(
      'No error came in 1,200 runs of 1.0.4. Too few came before to prove the repair.',
    )
  })

  it('is proven by the errors that did not come', () => {
    expect(stands({ state: 'proven', version: '1.0.4', expected: 31.2 })).toBe(
      '31 errors were expected after 1.0.4, and none came.',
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
  it('says when the agent gave its last sign', () => {
    expect(said([30, { does: 'take', agent: 'Ada' }], [9, { does: 'alive', agent: 'Ada' }])).toBe(
      'An agent has it, and gave a sign 9 minutes ago.',
    )
  })

  it('says so when there was none for ten minutes', () => {
    expect(said([10, { does: 'take', agent: 'Ada' }])).toBe(
      'An agent has it, and gave no sign for 10 minutes.',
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
    ).toBe('An agent has it, and gave a sign 2 minutes ago.')
    expect(said(...asked, [25, { does: 'choose', choice: 0 }])).toBe(
      'An agent has it, and gave no sign for 25 minutes.',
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
      marks(Handover.counted({ errors: 188, repositories: 71, first, versions: ['1.0.4'] }, clock)),
    ).toEqual([
      ['errors', '188 errors'],
      ['repositories', 'about 71 repositories'],
      ['version', '1.0.4'],
    ])
    expect(
      marks(
        Handover.counted(
          { errors: 2, repositories: null, first, versions: ['1', '2', '3'] },
          clock,
        ),
      ),
    ).toEqual([
      ['errors', '2 errors'],
      ['versions', '3 versions'],
    ])
    expect(
      marks(Handover.withoutYou({ waitsFor: 'a go', errors: 34, during: HOUR, silentFor: 0 })),
    ).toEqual([['rate', 'about 34 more errors']])
    expect(marks(Handover.trust(5))).toEqual([['held', 'Five repairs']])
  })

  it('says so of a repair as well', () => {
    const proving = { state: 'being proven', version: '1.0.4', runs: 9, provenAt: null } as const
    const back = { state: 'back', version: '1.0.4', came: 6, expected: 5 } as const

    expect(marks(Handover.repair(proving, clock))).toEqual([
      ['runs', '9 runs'],
      ['version', '1.0.4'],
    ])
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
  const some = counts.flatMap((came) =>
    counts.flatMap((proven) => counts.map((failed) => ({ came, proven, failed }))),
  )
  const told = some.map((each) => Handover.opening({ ...night, ...each }, clock).below)

  it('has one and many right', () => {
    const wrong = /\b1 (?:problems|repairs)\b|\b(?:0|2|13) (?:problem|repair)\b/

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
