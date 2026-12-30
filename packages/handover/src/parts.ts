import type { News, ProblemsInState, ProblemState, WhyState } from '@reflex/ledger'
import { Best } from './best.ts'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { capital, Handover } from './handover.ts'
import { Harm } from './harm.ts'
import { Pressing } from './pressing.ts'
import { Thing, type AskingThing, type Found, type FoundWhy } from './thing.ts'
import { say, Wording } from './wording.ts'

/** What a person does with the things under it: docs/specs/004-interface-design/pages.md. */
export type PartName = 'Decide' | 'Can wait' | 'Look' | 'Only counted'

export type Part = {
  readonly name: PartName
  readonly things: readonly Thing[]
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

const drawn = <One>({ all, first }: InState<One>, draw: (one: One) => Thing): Things => ({
  all,
  first: first.map(draw),
})

const sumOf = (all: readonly HowMany[]): number => all.reduce((sum, { count }) => sum + count, 0)

const allOf = (states: readonly Things[]): readonly HowMany[] => states.flatMap(({ all }) => all)

/** What people meet stands before what is only over its budget. */
const byHarm = ({ problem: one }: Found, { problem: other }: Found): number =>
  Number(one.measured !== null) - Number(other.measured !== null) || Harm.byWorst(one, other)

/** What Later leaves as it is, and until when. */
const laterOf = ({ said, kind, presses, withoutYou }: AskingThing): string => {
  const { asked, pressing, waiting } = Choice.untilThen
  const stays = Wording.text(withoutYou)
  if (kind !== undefined) return stays
  return `${stays} ${said !== undefined ? asked : presses ? pressing : waiting}`
}

/** It stands beside Later, as what each choice brings does. */
const withLater = (thing: AskingThing): Thing => {
  const brings = laterOf(thing)
  return {
    ...thing,
    choices: thing.choices.map((one) => (one.asks === null ? { ...one, brings } : one)),
  }
}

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
  return withLater({
    ...rest,
    ...harmOf(found, thing),
    ...(isBack ? { stands: say`Its repair did not hold.` } : {}),
    choices: Best.among(choices, problem, thing.line),
  })
}

/** How many of each project do not go on, among those that need nobody's answer. */
const thatWait = (told: readonly Told[]): readonly HowMany[] =>
  told.map(({ project, news: { problems, goingOn } }) => ({
    project,
    count: problems.new.all + problems.back.all - goingOn.new - goingOn.back,
  }))

const thatGoOn = (told: readonly Told[]): readonly HowMany[] =>
  told.map(({ project, news: { goingOn } }) => ({ project, count: goingOn.new + goingOn.back }))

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

const partOf = (
  name: PartName,
  shown: readonly Thing[],
  all: readonly HowMany[],
  tellsMore: typeof Handover.moreAt,
): Part[] => {
  const left = leftOut(all, shown)
  if (sumOf(all) === 0) return []
  return [{ name, things: shown, more: left.length === 0 ? null : tellsMore(name, left) }]
}

/** On its own page a project is not named. */
const moreHere: typeof Handover.moreAt = (name, left) => Handover.more(name, sumOf(left))

/** What needs a person and what goes on without one. */
export const Parts = {
  /** The problems of a project that stand under Decide, for what is told there is not told above it. */
  askedOf: (parts: readonly Part[], project: string): readonly number[] =>
    parts
      .filter(({ name }) => name === 'Decide')
      .flatMap(({ things }) => things.filter((thing) => thing.project === project))
      .flatMap(({ number }) => number ?? []),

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
    const goesOn = [
      whys('answered'),
      ...(['proven', 'repaired', 'in hand', 'waiting'] as const).map((state) =>
        drawn(inState(told, state), (found) => Thing.toLookAt(found, clock)),
      ),
      whys('in hand'),
      whys('waiting'),
    ]
    const [wondering, trusts, close] = [whys('asking'), trustsIn(told), tooCloseIn(told, clock)]

    const open = [...fresh.first, ...back.first].toSorted(byHarm)
    const pressing = [...open.filter(({ problem }) => Pressing.problem(problem)), ...asking.first]
    const waiting = open.filter(({ problem }) => !Pressing.problem(problem))
    const toDecide = [
      ...pressing.toSorted(byHarm).map((found) => weighed(found, clock)),
      ...wondering.first.filter(isAsking).map(withLater),
    ]
    const canWait = [
      ...waiting.map((found) => weighed(found, clock)),
      ...[...trusts.first, ...close.first].filter(isAsking).map(withLater),
    ]
    const [decide, wait, goOn] = [
      [...thatGoOn(told), ...asking.all, ...wondering.all],
      [...thatWait(told), ...trusts.all, ...close.all],
      allOf(goesOn),
    ]
    return {
      needYou: sumOf(decide),
      canWait: sumOf(wait),
      goOn: sumOf(goOn),
      parts: [
        ...partOf('Decide', toDecide.slice(0, most.Decide), decide, tellsMore),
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
