import {
  FactAt,
  type News,
  type ProblemsInState,
  type ProblemState,
  type ReportState,
  type ReportWhole,
  type WhyState,
} from '@reflex/ledger'
import { BadAsk } from './bad-ask.ts'
import { Best } from './best.ts'
import type { Clock } from './clock.ts'
import { capital, Handover } from './handover.ts'
import { Harm } from './harm.ts'
import { InHand } from './in-hand.ts'
import { Later } from './later.ts'
import { Pressing } from './pressing.ts'
import { Thing, type AskingThing, type Found, type FoundWhy } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What a person does with the things under it: docs/specs/004-interface-design/pages.md. */
export type PartName = 'Decide' | 'Can wait' | 'Look' | 'Only counted'

export type Part = {
  readonly name: PartName
  readonly things: readonly Thing[]
  /** Whether anybody works on what can wait, or null of any other part. */
  readonly works: string | null
  /** How many more there are, or null when these are all. */
  readonly more: Wording | null
}

/** What a project that answered told. */
export type Told = { readonly project: string; readonly news: News }

/** How many things each part shows, and whether the page is that of a project alone. */
type Room = {
  readonly most: { readonly [name in Exclude<PartName, 'Only counted'>]: number }
  readonly isAlone: boolean
}

/** How many things of a part one project has. */
export type HowMany = { readonly project: string; readonly count: number }

/** Everything in a state, of all projects together, and how many each of them has. */
type InState<One> = { readonly all: readonly HowMany[]; readonly first: readonly One[] }

type Things = InState<Thing>

const inState = (told: readonly Told[], state: ProblemState): InState<Found> => ({
  all: told.map(({ project, news }) => ({ project, count: news.problems[state].all })),
  first: told.flatMap(({ project, news }) =>
    news.problems[state].first.map((problem) => ({ project, problem })),
  ),
})

const whysIn = (told: readonly Told[], state: WhyState): InState<FoundWhy> => ({
  all: told.map(({ project, news }) => ({ project, count: news.whys[state].all })),
  first: told.flatMap(({ project, news: { users, whys } }) =>
    whys[state].first.map((why) => ({ project, users, why })),
  ),
})

const trustsIn = (told: readonly Told[]): Things => ({
  all: told.map(({ project, news }) => ({ project, count: news.trusts.length })),
  first: told.flatMap(({ project, news }) =>
    news.trusts.map((asked) => Thing.ofTrust(project, asked)),
  ),
})

/** The budgets that are too close to tell. */
const tooCloseIn = (told: readonly Told[], clock: Clock): Things => ({
  all: told.map(({ project, news }) => ({ project, count: news.measured?.asking.all ?? 0 })),
  first: told.flatMap(({ project, news }) =>
    (news.measured?.asking.first ?? []).map((one) => Thing.tooClose(project, one, clock)),
  ),
})

const reportsIn = (
  told: readonly Told[],
  state: ReportState,
  draw: (project: string, report: ReportWhole) => Thing,
): Things => ({
  all: told.map(({ project, news }) => ({ project, count: news.reports[state].all })),
  first: told.flatMap(({ project, news }) =>
    news.reports[state].first.map((report) => draw(project, report)),
  ),
})

const drawn = <One>({ all, first }: InState<One>, draw: (one: One) => Thing): Things => ({
  all,
  first: first.map(draw),
})

const sumOf = (all: readonly HowMany[]): number => all.reduce((sum, { count }) => sum + count, 0)

const allOf = (states: readonly Things[]): readonly HowMany[] => states.flatMap(({ all }) => all)

const isReport = ({ report }: Thing): boolean => report !== undefined

/**
 * What one person wrote stands behind what more of them meet, so without a place that is kept for it
 * nobody would read it on a bad day.
 */
const withReport = (things: readonly Thing[], most: number): readonly Thing[] => {
  const [shown, left] = [things.slice(0, most), things.slice(most)]
  const first = left.find(isReport)
  return first === undefined || shown.some(isReport) ? shown : [...shown.slice(0, -1), first]
}

/** What people meet stands before what is only over its budget. */
const byHarm = ({ problem: one }: Found, { problem: other }: Found): number =>
  Number(one.measured !== null) - Number(other.measured !== null) || Harm.byWorst(one, other)

const isAsking = (thing: Thing): thing is AskingThing =>
  thing.choices !== undefined && thing.withoutYou !== undefined

const harmOf = ({ problem }: Found, { line }: Thing): Pick<Thing, 'harm'> => {
  if (!problem.measured) return { harm: Harm.of(problem) }
  return line === undefined
    ? {}
    : {
        harm: {
          is: 'over budget',
          says: say`${capital(line.says)}. No error comes of it.`,
          brief: null,
        },
      }
}

/**
 * A problem with what somebody goes by who decides: how bad it is, and which choice is best. What it
 * is made of stands on its own page.
 */
const weighed = (found: Found, clock: Clock): Thing => {
  const { problem } = found
  const isBack = problem.standing.state === 'back'
  const thing = isBack ? Thing.toCheck(found, clock) : Thing.toDecide(found, clock)
  const { counted: _, chart: __, choices, ...rest } = thing
  const told = {
    ...rest,
    ...harmOf(found, thing),
    ...(isBack ? { stands: say`Its repair did not hold.` } : {}),
    choices: Best.among(choices, problem),
  }
  return Later.told(told, problem.measured)
}

/** How many of each project do not go on, among those that need nobody's answer. */
const thatWait = (told: readonly Told[]): readonly HowMany[] =>
  told.map(({ project, news: { problems, pressing } }) => ({
    project,
    count: problems.new.all + problems.back.all - pressing.new - pressing.back,
  }))

const thatGoOn = (told: readonly Told[]): readonly HowMany[] =>
  told.map(({ project, news: { pressing } }) => ({ project, count: pressing.new + pressing.back }))

/** The first of each state, then the second of each, and so on, as many as there is room for. */
const someOfEach = (states: readonly Things[], most: number): readonly Thing[] => {
  const longest = Math.max(...states.map(({ first }) => first.length))
  const inRounds = Array.from({ length: longest }, (_, round) =>
    states.flatMap(({ first }) => first.slice(round, round + 1)),
  )
  const chosen = new Set(inRounds.flat().slice(0, most))

  return states.flatMap(({ first }) => first.filter((thing) => chosen.has(thing)))
}

/** How many of each project are not shown, in the order of the projects. */
const leftOut = (all: readonly HowMany[], shown: readonly Thing[]): readonly HowMany[] =>
  [...Map.groupBy(all, ({ project }) => project)].flatMap(([project, counts]) => {
    const count = sumOf(counts) - shown.filter((thing) => thing.project === project).length
    return count === 0 ? [] : [{ project, count }]
  })

/** Said once for the whole list, for a name stands only where somebody works on one of them. */
const worksOn = (shown: readonly Thing[], all: number): string | null => {
  const idle = all - shown.filter(({ agent }) => agent !== undefined).length
  if (idle === 0) return null
  if (idle < all) return `Nobody works on the other${idle === 1 ? '' : 's'}.`
  return all === 1 ? 'Nobody works on it.' : 'Nobody works on any of these.'
}

/** The agents that find something out about a problem or a measurement of a project, by where that stands. */
const askedAbout = (told: readonly Told[]): ReadonlyMap<string, string> =>
  new Map(
    told.flatMap(({ project, news }) =>
      [...news.whys['in hand'].first, ...news.whys.waiting.first].flatMap(({ fact, task }) => {
        // Nobody has yet what only waits.
        if (task.state !== 'in hand') return []
        const at = 'problem' in fact ? String(fact.problem) : FactAt.address(fact)
        return [[`${project}/${at}`, InHand.shortName(task.agent)] as const]
      }),
    ),
  )

const partOf = (
  name: PartName,
  shown: readonly Thing[],
  all: readonly HowMany[],
  tellsMore: typeof Handover.moreAt,
): Part[] => {
  const left = leftOut(all, shown)
  if (sumOf(all) === 0) return []
  return [
    {
      name,
      things: shown,
      works: name === 'Can wait' ? worksOn(shown, sumOf(all)) : null,
      more: left.length === 0 ? null : tellsMore(name, left),
    },
  ]
}

/** On its own page a project is not named. */
const moreHere: typeof Handover.moreAt = (name, left) => Handover.more(name, sumOf(left))

/** Where all of it stands behind its project: a problem at its number, and what happens at its words. */
const placeOf = ({ number, fact, report }: Thing): readonly string[] => {
  if (number !== undefined) return [String(number)]
  if (report !== undefined) return []
  return fact === undefined ? [] : [fact.slice(fact.indexOf('/') + 1)]
}

type BadFound = { readonly among: number; readonly thing: AskingThing }

/** What the makers call bad and nobody decided about, the most harm first. */
const badIn = (told: readonly Told[], clock: Clock): InState<BadFound> => {
  const each = told.map(({ project, news: { pulse } }) => ({
    project,
    those: pulse.felt
      .filter((bad) => BadAsk.needsOne(bad))
      .map((bad) => ({
        among: bad.among,
        thing: BadAsk.of(project, pulse.vital.counts, bad, clock),
      })),
  }))
  return {
    all: each.map(({ project, those }) => ({ project, count: those.length })),
    first: each.flatMap(({ those }) => those).toSorted((one, other) => one.among - other.among),
  }
}

/** Each stands before the first problem that fewer meet. What is only over its budget nobody meets. */
const inPlace = (
  problems: readonly Found[],
  bad: readonly BadFound[],
  clock: Clock,
): readonly Thing[] => {
  const placeAmong = (among: number): number => {
    const nth = problems.findIndex(
      ({ problem }) => problem.measured !== null || Harm.each(problem) > among,
    )
    return nth < 0 ? problems.length : nth
  }
  const before = Map.groupBy(bad, ({ among }) => placeAmong(among))
  const badAt = (nth: number) => (before.get(nth) ?? []).map(({ thing }) => thing)
  return [
    ...problems.flatMap((found, nth) => [...badAt(nth), weighed(found, clock)]),
    ...badAt(problems.length),
  ]
}

/** Without those that stand under Decide with what their agent answered. */
const besides = ({ all, first }: Things, asked: readonly Thing[]): Things => {
  const isAsked = (thing: Thing): boolean =>
    asked.some(({ project, fact }) => project === thing.project && fact === thing.fact)
  const gone = first.filter(isAsked)
  return {
    all: all.map(({ project, count }) => ({
      project,
      count: count - gone.filter((thing) => thing.project === project).length,
    })),
    first: first.filter((thing) => !isAsked(thing)),
  }
}

/** What needs a person and what goes on without one. */
export const Parts = {
  /** What of a project stands under Decide, by its address, for what is told there is not told above it. */
  askedOf: (parts: readonly Part[], project: string): readonly string[] =>
    parts
      .filter(({ name }) => name === 'Decide')
      .flatMap(({ things }) => things.filter((thing) => thing.project === project))
      .flatMap(placeOf),

  /** The same under Decide or Can wait of one project, right under the top of its page. */
  shownOf: (parts: readonly Part[]): readonly string[] =>
    parts
      .filter(({ name }) => name === 'Decide' || name === 'Can wait')
      .flatMap(({ things }) => things.flatMap(placeOf)),

  /** Of one project on its own page, or of all of them on the first. */
  of: (told: readonly Told[], { most, isAlone }: Room, clock: Clock) => {
    const tellsMore = isAlone ? moreHere : Handover.moreAt
    const [fresh, asking, back] = [
      inState(told, 'new'),
      inState(told, 'asking'),
      inState(told, 'back'),
    ]
    const whys = (state: WhyState) =>
      drawn(whysIn(told, state), (found) => Thing.ofWhy(found, clock))
    const bad = badIn(told, clock)
    const reports = (state: Exclude<ReportState, 'asking'>) =>
      reportsIn(told, state, (project, one) => Thing.reportAtWork(project, one, clock))
    const reported = reportsIn(told, 'asking', (project, one) =>
      Thing.ofReport(project, one, clock),
    )
    const goesOn = [
      besides(
        whys('answered'),
        bad.first.map(({ thing }) => thing),
      ),
      ...(['closed', 'proven', 'repaired', 'in hand', 'waiting'] as const).map((state) =>
        drawn(inState(told, state), (found) => Thing.toLookAt(found, clock)),
      ),
      reports('in hand'),
      reports('waiting'),
      whys('in hand'),
      whys('waiting'),
    ]
    const [wondering, trusts, close] = [whys('asking'), trustsIn(told), tooCloseIn(told, clock)]

    const open = [...fresh.first, ...back.first].toSorted(byHarm)
    const pressing = [...open.filter(({ problem }) => Pressing.problem(problem)), ...asking.first]
    const waiting = open.filter(({ problem }) => !Pressing.problem(problem))
    const toDecide = [
      ...inPlace(pressing.toSorted(byHarm), bad.first, clock),
      ...reported.first.filter(isAsking).map((one) => Later.told(one)),
      ...wondering.first.filter(isAsking).map((one) => Later.told(one)),
    ]
    const agents = askedAbout(told)
    const canWait = [
      ...waiting.map((found) => weighed(found, clock)),
      ...[...trusts.first, ...close.first].filter(isAsking).map((one) => Later.told(one)),
    ].map((thing) => {
      const agent = agents.get(`${thing.project}/${thing.number ?? thing.fact}`)
      return agent === undefined ? thing : { ...thing, agent }
    })
    const [decide, wait, goOn] = [
      [...bad.all, ...thatGoOn(told), ...asking.all, ...reported.all, ...wondering.all],
      [...thatWait(told), ...trusts.all, ...close.all],
      allOf(goesOn),
    ]
    return {
      needYou: sumOf(decide),
      canWait: sumOf(wait),
      goOn: sumOf(goOn),
      parts: [
        ...partOf('Decide', withReport(toDecide, most.Decide), decide, tellsMore),
        ...partOf('Can wait', canWait.slice(0, most['Can wait']), wait, tellsMore),
        ...partOf('Look', someOfEach(goesOn, most.Look), goOn, tellsMore),
      ],
    }
  },

  /** What nobody is asked to repair, as a part of its own. */
  onlyCounted: (project: string, { all, first }: ProblemsInState, clock: Clock): readonly Part[] =>
    partOf(
      'Only counted',
      first.map((problem) => Thing.onlyCounted({ project, problem }, clock)),
      [{ project, count: all }],
      moreHere,
    ),
} as const
