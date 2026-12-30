import { Day } from '@reflex/counting'
import type { News, ProblemInNews, Vital } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import type { Answer } from './first-page.ts'
import { Lane, type Health } from './lane.ts'
import { answer, clock, hoursOf, inHand, now, problem, pulseOf, repairedIn } from './night.ts'
import { measuring, nights } from './rounds-story.ts'
import { say, Wording } from './wording.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const laneOf = ({ project, news, isRenewing }: Answer) =>
  isRenewing ? Lane.renewed(project) : Lane.of(project, news, clock)
const saysOf = (one: Answer) => Wording.text(Lane.why(laneOf(one)))

/** A problem of which so many errors came in these hours, and of which more come at this rate. */
const coming = (
  came: Record<number, number>,
  rate: Partial<ProblemInNews['rate']> = {},
  more: Partial<ProblemInNews> = {},
) =>
  problem(1, {
    hours: hoursOf(came),
    errors: Object.values(came).reduce((sum, one) => sum + one, 0),
    rate: { errors: 30, during: 6 * HOUR, silentFor: 0, goesOn: false, ...rate },
    ...more,
  })

/** What had so many errors in 100,000 runs, in the versions that have it. */
const met = (errors: number, runs = 100_000): Partial<ProblemInNews> => ({
  versions: [{ version: { name: '1.0.4', cameOut: now - DAY }, errors, runs }],
})

const goesOn = coming({ 22: 10, 23: 20 }, { goesOn: true }, met(30, 2160))
const seldom = { ...goesOn, ...met(30) }
const once = coming({ 3: 1 }, { errors: 0, during: DAY, silentFor: 19 * HOUR })
const waiting = { task: Task.put('repair', now - HOUR) }

/** Two groups that are measured each night, of which so many went over their budgets lately. */
const measuredIn = (over: number): News['measured'] =>
  measuring(
    ['Moving a stop', 'Opening'].map((group, nth) => ({
      group,
      values: [...nights(9, 40), ...nights(3, nth < over ? 73 - nth : 40)],
    })),
  ).news(now - DAY, now, 4).measured
const measured = measuredIn(1)

const silent = answer('quay', {}, { pulse: pulseOf({}, { ran: 0 }), lastMessage: now - 30 * HOUR })

const broke = 'Downloads run out of disk while they unpack.'
const backAgain = problem(1, {
  ...goesOn,
  standing: { state: 'back', came: 2, expected: 4 },
})

const having = (...problems: ProblemInNews[]) => answer('tram', { new: problems })

// docs/specs/004-interface-design/pages.md, "The lanes"
describe('the health of a project', () => {
  it.each<[string, Answer]>([
    ['No answer', { project: 'tram', news: null }],
    ['Failing', answer('tram', { new: [goesOn] })],
    ['Failing', answer('tram', { back: [goesOn] })],
    ['Failing', answer('tram', { asking: [goesOn] })],
    ['Has errors', having(seldom)],
    ['Failing', having(seldom, goesOn)],
    ['Quiet again', answer('tram', { new: [once] })],
    ['Silent', silent],
    ['Over budget', answer('quay', {}, { ...silent.news, lastMessage: null, measured })],
    ['In repair', answer('tram', { 'in hand': [once] })],
    ['In repair', answer('tram', { waiting: [once] })],
    ['Over budget', answer('tram', {}, { measured })],
    ['Well', answer('tram', {}, { measured: measuredIn(0) })],
    ['Well', answer('tram', { proven: [once], repaired: [once] })],
  ])('is %s', (word, one) => {
    expect(laneOf(one).word).toBe(word)
  })

  // docs/specs/004-interface-design/parts.md, "The harm"
  it('is failing where one in a hundred of those who use it meet what goes on', () => {
    expect(laneOf(having({ ...goesOn, ...met(1, 100) })).health).toBe('failing')
    expect(laneOf(having({ ...goesOn, ...met(1, 106) })).health).toBe('has errors')
    // Of how many nobody told, but others got through, or nobody did.
    const untold = { ...goesOn, ...met(3, 0) }
    expect(laneOf(having(untold)).health).toBe('has errors')
    expect(
      laneOf(answer('tram', { new: [untold] }, { pulse: pulseOf({}, { ran: 0 }) })).health,
    ).toBe('failing')
  })

  it('is failing for as long as errors keep coming, although an agent has them', () => {
    const held = { ...goesOn, task: inHand() }

    expect(laneOf(answer('tram', { 'in hand': [held] })).health).toBe('failing')
    expect(laneOf(answer('tram', { waiting: [{ ...goesOn, ...waiting }] })).health).toBe('failing')
  })

  it('is well where the last error of what waits for a go came more than a day ago', () => {
    expect(laneOf(answer('tram', { new: [coming({})] })).health).toBe('well')
  })
})

describe('why it is so', () => {
  it.each<[string, Answer]>([
    ['Nothing of it is counted here.', { project: 'tram', news: null }],
    [
      `${broke} 30 errors in 24 hours, about 1 in 72 runs. The last one came within the last hour, and more come.`,
      having(goesOn),
    ],
    [
      `${broke} 30 errors in 24 hours, about 1 in 72 runs. The last one came within the last hour, and more come. Its repair did not hold.`,
      answer('tram', { back: [backAgain] }),
    ],
    // A daily run that came 20 hours ago is not late yet.
    [
      'The last message came 20 hours ago.',
      answer('quay', {}, { ...silent.news, lastMessage: now - 20 * HOUR }),
    ],
    ['The last message came 1 day ago.', silent],
    ['It waits for its first message.', answer('quay', {}, { ...silent.news, lastMessage: null })],
    ['Moving a stop is slow.', answer('tram', {}, { measured })],
    [
      'Moving a stop is slow. One more is over its budget.',
      answer('tram', {}, { measured: measuredIn(2) }),
    ],
    ['Moving a stop is slow. One repair held.', answer('tram', { proven: [once] }, { measured })],
    ['', answer('tram', {})],
    ['', answer('tram', {}, { pulse: pulseOf({}, { mended: { 3: 9 } }) })],
    [
      '588 errors of what is repaired by now.',
      answer('tram', {}, { pulse: pulseOf({}, { mended: { 3: 500, 4: 88 } }) }),
    ],
    [
      `${broke} An error came once in 5 runs, 19 hours ago. In all 1 error, and 12 of what is repaired by now.`,
      answer(
        'tram',
        { new: [once] },
        { pulse: pulseOf({}, { errors: { 23: 1 }, mended: { 3: 12 } }) },
      ),
    ],
    [
      'An agent works on one problem. One repair held.',
      answer('tram', { 'in hand': [once], proven: [once] }),
    ],
    [
      'Two wait for an agent. One repair held, and two repairs are watched.',
      answer('tram', { waiting: [once, once], proven: [once], repaired: [once, once] }),
    ],
    [
      'An agent works on one problem, and one waits for an agent. Two repairs held, and one repair is watched.',
      answer('tram', {
        'in hand': [once],
        waiting: [once],
        proven: [once, once],
        repaired: [once],
      }),
    ],
  ])('says %j', (says, one) => {
    expect(saysOf(one)).toBe(says)
  })

  it('goes by what goes on and most of them meet, and else by what came last', () => {
    const stopped = coming({ 2: 900 }, { silentFor: 5 * HOUR }, met(900, 1000))

    expect(saysOf(having(stopped, seldom, goesOn, once))).toMatch(/ 30 errors .* 1 in 72 runs/)
    expect(saysOf(having(stopped, seldom))).toMatch(/ 30 errors .* 1 in 3,300 runs/)
    expect(saysOf(having(once, stopped))).toMatch(/ 900 errors /)
    const later = coming({ 20: 1 }, { silentFor: 3 * HOUR })
    expect(saysOf(having(stopped, later))).toMatch(
      / 900 errors .* 5 hours ago\. .* An error came once .* 3 hours ago\.$/,
    )
  })

  it('says when the last error came where its columns end later than its first reason', () => {
    const stopped = coming({ 2: 900 }, { silentFor: 5 * HOUR }, met(900, 1000))
    const later = coming({ 20: 1 }, { silentFor: 3 * HOUR })
    const pulse = pulseOf({}, { errors: [900, 1] })
    const lane = laneOf(answer('tram', { new: [stopped, later] }, { pulse }))
    const reason = { about: say`Far fewer than usual`, at: null, ask: null, says: say`.` }
    const inShort = Lane.inShort({ ...lane, reasons: [...lane.reasons, reason] })

    expect(lane.says).toBeNull()
    expect(Wording.text(Lane.why(inShort))).toMatch(
      /5 hours ago\. Two more on its page\. In all 901 errors, the last one 3 hours ago\.$/,
    )

    const back = { ...goesOn, rate: { ...goesOn.rate, silentFor: 5 * HOUR, pause: 9 * HOUR } }
    const asked = Lane.of('tram', answer('tram', { new: [back, later] }, { pulse }).news, clock, [
      '1',
    ])
    expect(Wording.text(Lane.why(asked))).toBe(
      'Problem 1 comes and goes, and waits for you. The last one came 5 hours ago. In all 901 errors, the last one 3 hours ago.',
    )
  })

  it('says of what the page asks beside it that alone, and never the same twice', () => {
    const asks = [goesOn, { ...goesOn, rate: { ...goesOn.rate, goesOn: false } }]
    const lanes = asks.map((one) => Lane.of('tram', having(one).news, clock, ['1']))

    expect(lanes.map((lane) => Wording.text(Lane.why(lane)))).toEqual([
      'Problem 1 goes on, and waits for you. The last one came within the last hour.',
      'Problem 1 waits for you. The last one came within the last hour.',
    ])
  })

  it('begins with what somebody could not do, where its makers said so', () => {
    const inPeople = { sentence: null, harm: 'could not get off' }

    expect(saysOf(having({ ...seldom, ...inPeople }))).toMatch(
      /^Somebody could not get off\. 30 errors in 24 hours, about 1 in 3,300 runs/,
    )
    expect(saysOf(having({ ...once, ...inPeople }))).toBe(
      'Somebody could not get off. An error came once in 5 runs, 19 hours ago.',
    )

    // Whoever repaired it says all of it in one sentence.
    const task = { ...repairedIn('1.0.5'), noticed: 'saw an empty tram' }
    const back = { ...once, task, standing: { state: 'back', came: 1, expected: 4 } } as const
    expect(saysOf(answer('tram', { back: [back] }))).toBe(
      'Once in 5 runs, 19 hours ago, somebody saw an empty tram, says mender-1. Its repair did not hold.',
    )
  })

  it('says beside what fails who has it', () => {
    expect(saysOf(answer('tram', { waiting: [{ ...goesOn, ...waiting }] }))).toMatch(
      /and more come\. It waits for an agent\.$/,
    )
    expect(saysOf(answer('tram', { 'in hand': [{ ...goesOn, task: inHand() }] }))).toMatch(
      /and more come\. An agent works on it\.$/,
    )
  })
})

const vitalOf = (vital: Partial<Vital>) =>
  laneOf(answer('tram', {}, { pulse: pulseOf(vital) })).vital

const turns = (now24: number, before: number | null): Partial<Vital> => ({
  counts: { group: 'Turns', called: ['turn', 'turns'] },
  lately: { now: now24, before, isWorkedOut: false },
})
const called = (group: string, words: readonly [string, string] | null, came: number) => ({
  counts: { group, called: words },
  lately: { now: came, before: null, isWorkedOut: false },
})

const onDay = (came: number, each: readonly number[]) =>
  laneOf(answer('tram', {}, { pulse: pulseOf({ ...turns(came, null), each: [...each, 3] }) }))

// docs/specs/006-counting/pulse.md, "A usual day"
describe('a day that is not like the others', () => {
  it.each([
    [90, 'Far fewer turns than usual, for a usual day brings 400.'],
    [1300, 'Far more turns than usual, for a usual day brings 400.'],
    [100, ''],
    [1200, ''],
  ])('is said of %i where other days brought 200 to 600', (came, says) => {
    expect(Wording.text(Lane.why(onDay(came, [200, 600, 300, 400, 500])))).toBe(says)
  })

  it('is not known of three days, nor of so few that chance explains it', () => {
    expect(onDay(0, [200, 600, 300]).reasons).toEqual([])
    expect(onDay(0, [12, 14, 19, 11, 18]).reasons).toEqual([])
  })

  it('is not known where too many came to tell', () => {
    const vital = { ...turns(1, null), each: [90, 90, 90, 90, 1], lately: null }
    expect(laneOf(answer('tram', {}, { pulse: pulseOf(vital) })).reasons).toEqual([])
  })

  it('is not known of what is told by the month', () => {
    const vital = {
      counts: 'repositories',
      each: [900, 900, 900, 900, 900, 1],
      lately: null,
    } as const
    expect(laneOf(answer('tram', {}, { pulse: pulseOf(vital) })).reasons).toEqual([])
  })

  it('leads to what happens there', () => {
    expect(onDay(9, [200, 600, 300, 400]).reasons).toMatchObject([{ at: 'happened' }])
  })
})

// docs/specs/004-interface-design/pages.md, "The lanes"
describe('what the makers of a project call bad', () => {
  const cutOff = {
    name: 'Turns cut off',
    count: 206,
    event: ['turn', 'failed', 'restart'],
    isOfVital: true,
    among: 10,
    day: Day.of(new Date('2026-11-29')),
    became: null,
  } as const
  const laneWith = (bad: Partial<News['pulse']['bad']>, problems: readonly ProblemInNews[] = []) =>
    laneOf(
      answer(
        'tram',
        { new: problems },
        { pulse: pulseOf(turns(2086, 1500), { bad: { ...cutOff, ...bad } }) },
      ),
    )

  it('is said with its share, beside what fails, and leads to its page', () => {
    const lane = laneWith({}, [goesOn])

    expect(lane.reasons.map(({ at }) => at)).toEqual(['happened/turn/failed/restart', '1'])
    expect(Wording.text(Lane.why(lane))).toMatch(
      /^Turns cut off, 206 times in 24 hours, about one to every 10 turns\. .* and more come\.$/,
    )
  })

  it('says what became of it, and leads to where somebody asks why', () => {
    const lane = laneWith({ became: { count: 204, says: 'went on by themselves', others: null } })

    expect(Wording.text(Lane.why(lane))).toMatch(
      /one to every 10 turns\. All but 2 of them went on by themselves\.$/,
    )
    expect(lane.reasons).toMatchObject([{ ask: '2026-11-29/happened/turn/failed/restart' }])
    expect(laneWith({ event: null }, [goesOn]).reasons).toMatchObject([
      { ask: null },
      { ask: null },
    ])
  })

  it('stands behind a problem that more of them meet, and behind any where it is of another kind', () => {
    const worse = { ...goesOn, ...met(300, 900) }

    expect(laneWith({}, [worse]).reasons.map(({ at }) => at)[0]).toBe('1')
    const among = 102
    expect(laneWith({ isOfVital: false, among }, [goesOn]).reasons.map(({ at }) => at)[0]).toBe('1')
  })

  it('is no error, so the project is as well as it was', () => {
    expect(laneWith({})).toMatchObject({ health: 'well', says: null })
  })

  it('has no share where it is of another kind, or nearly as often as the number itself', () => {
    const says = 'Turns cut off, 206 times in 24 hours.'

    expect(Wording.text(Lane.why(laneWith({ isOfVital: false })))).toBe(says)
    expect(Wording.text(Lane.why(laneWith({ count: 1900, among: 2086 / 1900 })))).toBe(
      says.replace('206', '1,900'),
    )
  })

  it('leads to all that happens where it is several events', () => {
    expect(laneWith({ event: null }).reasons).toMatchObject([{ at: 'happened' }])
  })

  it('is left out where it is less than one in twenty, or hardly ever came', () => {
    expect(laneWith({ count: 105 }).reasons).toHaveLength(1)
    expect(laneWith({ count: 104 }).reasons).toEqual([])
    const few = pulseOf(turns(3, null), { bad: { ...cutOff, count: 2 } })
    expect(laneOf(answer('tram', {}, { pulse: few })).reasons).toEqual([])
  })
})

const muchOf = (more: Vital['more'], came: number) => {
  const vital = vitalOf({ ...turns(came, 100), ...(more !== undefined && { more }) })
  return vital && Lane.much(vital)
}

describe('the number that a project is there for', () => {
  it.each<[string, Partial<Vital>]>([
    ['1,861 turns in 24 hours, the day before 1,490, up', turns(1861, 1490)],
    ['50 turns in 24 hours, the day before 100, down', turns(50, 100)],
    ['300 turns in 24 hours, the day before 100, up', turns(300, 100)],
    ['104 turns in 24 hours, the day before 100', turns(104, 100)],
    ['50 turns in 24 hours, the day before 50', turns(50, 50)],
    // So few can differ by chance alone.
    ['5 turns in 24 hours, the day before 12', turns(5, 12)],
    ['0 turns in 24 hours, the day before 400', turns(0, 400)],
    ['60 turns in 24 hours, the day before 0', turns(60, 0)],
    ['1 turn in 24 hours', turns(1, null)],
    ['1 routine in 24 hours', called('Routines', null, 1)],
    ['2 times the daily run in 24 hours', called('The daily run', null, 2)],
    ['1 searches in 24 hours', called('Searches', null, 1)],
    ['2 people in 24 hours', called('Who came', ['person', 'people'], 2)],
    [
      'about 311 visitors in 24 hours, the day before 204, up',
      { counts: 'visitors', lately: { now: 311, before: 204, isWorkedOut: true } },
    ],
    [
      'about 8,204 repositories this month, last month 9,655',
      { counts: 'repositories', each: [9655, 8204], lately: null },
    ],
    ['about 1 repository this month', { counts: 'repositories', each: [1], lately: null }],
  ])('is %s', (told, vital) => {
    const its = vitalOf(vital)
    const said = `${its?.isAbout ? 'about ' : ''}${its?.count} ${its?.of} ${its?.when}`
    const beside = its?.before ?? null

    expect([said, beside, its?.to].filter((part) => part !== null).join(', ')).toBe(told)
  })

  it('turns for the better or for the worse where its makers say what more of it is', () => {
    expect(muchOf('good', 300)).toBe('300 turns in 24 hours, better, the day before 100')
    expect(muchOf('good', 50)).toBe('50 turns in 24 hours, worse, the day before 100')
    expect(muchOf('bad', 50)).toBe('50 turns in 24 hours, better, the day before 100')
    expect(muchOf(undefined, 50)).toBe('50 turns in 24 hours, the day before 100')
  })

  it('is not known where there were too many to tell', () => {
    expect(vitalOf({ counts: 'repositories', each: [9655, null], lately: null })).toBeNull()
    expect(vitalOf({ counts: 'repositories', each: [null, 7], lately: null })?.before).toBeNull()
  })

  it('is not known of a project that did not answer', () => {
    expect(Lane.of('tram', null, clock)).toMatchObject({ vital: null, beat: null })
  })
})

describe('the last 24 hours', () => {
  it.each([
    ['Errors came in 2 of 24 hours.', { errors: { 3: 9, 7: 1 } }],
    [
      'Errors came in 1 of 24 hours, and errors of what is repaired by now came in 2.',
      { errors: { 3: 9 }, mended: { 1: 2, 2: 2 } },
    ],
    ['Errors came in 1 of 24 hours, and it ran in 0.', { errors: { 3: 9 }, ran: 0 }],
    ['Ran in all 24 hours.', {}],
    ['Ran in 0 of 24 hours.', { ran: 0 }],
  ])('say %j', (says, hours) => {
    const { beat } = laneOf(answer('tram', {}, { pulse: pulseOf({}, hours) }))

    expect(Wording.text(beat?.says ?? [])).toBe(says)
  })
})

const named: Readonly<Record<Health, (project: string) => Answer>> = {
  failing: (project) => answer(project, { new: [goesOn] }),
  'no answer': (project) => ({ project, news: null }),
  'has errors': (project) => answer(project, { new: [seldom] }),
  'quiet again': (project) => answer(project, { new: [once] }),
  late: (project) => ({ ...ranAgo(27), project }),
  silent: (project) => ({ ...silent, project }),
  'in repair': (project) => answer(project, { 'in hand': [once] }),
  'being renewed': (project) => ({ project, news: null, isRenewing: true }),
  'over budget': (project) => answer(project, {}, { measured }),
  new: (project) => answer(project, {}, { lastMessage: null, pulse: pulseOf({}, { ran: 0 }) }),
  well: (project) => answer(project, {}),
}

const togetherOf = (...all: readonly Answer[]) => Wording.text(Lane.together(all.map(laneOf)))

const ranAgo = (hours: number, each: readonly number[] = [1, 1, 1, 0], onTime = 3) =>
  answer(
    'quay',
    {},
    {
      lastMessage: now - hours * HOUR,
      pulse: pulseOf(
        {
          counts: { group: 'The daily run', called: null },
          each,
          onTime,
          lately: { now: 0, before: 1, isWorkedOut: false },
        },
        { ran: 0 },
      ),
    },
  )
const told = (lane: Lane) => [
  lane.word,
  lane.vital && Lane.much(lane.vital),
  Wording.text(Lane.why(lane)),
]

// docs/specs/006-counting/pulse.md, "When it is due"
describe('what runs by the clock', () => {
  it('says when it ran last, and when it is due', () => {
    expect(told(laneOf(ranAgo(20)))).toEqual([
      'Well',
      'the daily run at 12:40, yesterday',
      'It is due again about 12:40.',
    ])
  })

  it('says that it did not come yet, before that is late enough to be wrong', () => {
    const [word, , why] = told(laneOf(ranAgo(24.5)))

    expect([word, why]).toEqual(['Well', 'It was due at 08:10, and has not come yet.'])
  })

  it('says that it did not come, once that is late enough to be wrong', () => {
    expect(told(laneOf(ranAgo(27)))).toEqual([
      'Late',
      'the daily run at 05:40, yesterday',
      'It was due at 05:40, and has not come yet.',
    ])
  })

  it('says nothing of when it is due before it came at about the same time on three days', () => {
    const says = 'When it is due is told once it came at about the same time on three days.'

    expect(told(laneOf(ranAgo(20, [1, 0], 1)))).toEqual([
      'Well',
      'the daily run at 12:40, yesterday',
      says,
    ])
    expect(told(laneOf(ranAgo(30, [1, 1, 0], 2)))).toEqual([
      'Silent',
      'the daily run at 02:40, yesterday',
      says,
    ])
  })

  it('waits for its first message where only a test came', () => {
    const pulse = pulseOf({ lately: null }, { ran: 0 })
    const lane = laneOf(
      answer('quay', {}, { lastMessage: null, onlyChecked: now - 48 * HOUR, pulse }),
    )

    expect(lane).toMatchObject({ health: 'new', vital: null, beat: null })
    expect(Wording.text(Lane.why(lane))).toBe(
      'Only a check came yet, on 24 December. It waits for its first message.',
    )
  })

  it('goes by the days on which it came', () => {
    expect(laneOf(ranAgo(30, [1, 0, 1, 0])).word).toBe('Well')
  })
})

describe('a project among others', () => {
  it('has two reasons, or the first one and how many more there are', () => {
    const one = laneOf(having(once))
    const [reason] = one.reasons
    if (reason === undefined) throw new Error('it has a reason')
    const withSo = (many: number) =>
      Lane.inShort({ ...one, reasons: Array.from({ length: many }, () => reason) }).reasons

    expect(withSo(0)).toEqual([])
    expect(withSo(2)).toEqual([reason, reason])
    expect(withSo(3)[0]).toBe(reason)
    expect(withSo(3)).toMatchObject([{}, { at: null }])
    expect(Wording.text(withSo(3)[1]?.about ?? [])).toBe('Two more')
  })
})

describe('all projects', () => {
  it('stand with what is worst first, and else as they came', () => {
    const healths = Object.values(named)
    const all = [...healths, ...healths].map((project, nth) => laneOf(project(`p${nth}`)))

    expect(Lane.inOrder(all.toReversed()).map(({ project }) => project)).toEqual(
      healths.flatMap((_, nth) => [`p${nth + healths.length}`, `p${nth}`]),
    )
  })

  it('stand by how many meet what hurts, where they are as badly off', () => {
    const [few, many] = [having(seldom), having({ ...goesOn, ...met(1, 200) })].map(laneOf)

    expect(few && many && Lane.inOrder([few, many])).toEqual([many, few])
  })

  it('stand first of those that are well where there is something to say', () => {
    const [plain, quiet] = [laneOf(named.well('ferry')), onDay(9, [200, 600, 300, 400])]

    expect(Lane.inOrder([plain, quiet])).toEqual([quiet, plain])
  })

  it.each<[string, readonly Answer[]]>([
    ['All is well.', []],
    ['All is well.', [named.well('ferry')]],
    ['No project fails.', [named.well('ferry'), named['over budget']('tram')]],
    ['tram is in repair.', [named['in repair']('tram'), named['over budget']('ferry')]],
    ['tram and ferry are in repair.', [named['in repair']('tram'), named['in repair']('ferry')]],
    ['tram is late.', [named.late('tram'), named.silent('ferry')]],
    ['tram is silent.', [named.silent('tram'), named['in repair']('ferry')]],
    ['tram and ferry are silent.', [named.silent('tram'), named.silent('ferry')]],
    ['tram is quiet again.', [named['quiet again']('tram'), named.silent('ferry')]],
    ['tram has errors.', [named['has errors']('tram'), named['quiet again']('ferry')]],
    ['tram and ferry have errors.', ['tram', 'ferry'].map(named['has errors'])],
    ['tram is being renewed.', [named['being renewed']('tram'), named['over budget']('ferry')]],
    ['tram did not answer.', [named['no answer']('tram'), named['quiet again']('ferry')]],
    ['tram is failing.', [named['no answer']('ferry'), named.failing('tram')]],
    ['a, b and c are failing.', ['a', 'b', 'c'].map(named.failing)],
    ['Four projects are failing.', ['a', 'b', 'c', 'd'].map(named.failing)],
  ])('are told together: %s', (says, all) => {
    expect(togetherOf(...all)).toBe(says)
  })
})
