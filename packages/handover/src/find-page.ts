import { EventsFound, type EventFound, type FoundHere } from '@reflex/ledger'
import { Alike } from './alike.ts'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { addressOf } from './event-address.ts'
import { capital, Handover } from './handover.ts'
import { MeasurementTold } from './measurement-told.ts'
import { NoteTold } from './note-told.ts'
import { PageName } from './page-name.ts'
import { Pressing } from './pressing.ts'
import { Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What can be found, in the order in which it stands: what people have a name for comes first. */
const KINDS = ['projects', 'pages', 'problems', 'events', 'measurements', 'notes'] as const
export type FoundKind = (typeof KINDS)[number]

const DAY = 86_400_000

/** So many of each kind are shown together, and so many of the one kind that somebody chose. */
const [MOST, MOST_OF_ONE] = [5, 24]

export type FindAsked = {
  readonly words: string
  /** The one kind, and the one project, that somebody chose. */
  readonly kind: FoundKind | null
  readonly project: string | null
}

/** A project that was found, and the parts of it that lead on, by their addresses. */
export type FoundProject = {
  readonly project: string
  readonly says: Wording
  readonly ways: readonly { readonly name: string; readonly to: string }[]
}

/** What a project has by the words that are left once its own name is taken out, or null when it did not answer. */
export type FoundIn = { readonly project: string; readonly found: FoundHere | null }

/** A page, an event, a group, a timing or a measurement that was found, by its name, and where its page is. */
export type FoundEvent = {
  readonly project: string
  readonly at: string
  readonly is: 'page' | EventFound['is'] | 'measurement' | 'note'
  readonly name: string
  /** What its makers' own words for it are, where that is not its name. */
  readonly words: string | null
  readonly says: Wording
}

/** What some words mean: docs/specs/004-interface-design/parts.md, "Find". */
export type FindPage = {
  readonly asked: FindAsked
  /** The words themselves, for they are marked in what was found. */
  readonly words: readonly string[]
  readonly says: Wording
  readonly projects: readonly FoundProject[]
  /** Whether nothing was found, and these projects only have a name that is nearly it. */
  readonly isNearly: boolean
  readonly pages: readonly FoundEvent[]
  readonly problems: readonly Thing[]
  readonly events: readonly FoundEvent[]
  readonly measurements: readonly FoundEvent[]
  readonly notes: readonly FoundEvent[]
  /** The kinds of which there is something, in the order in which they stand, with how many there are. */
  readonly kinds: readonly { readonly kind: FoundKind; readonly all: number }[]
  /** The projects in which something was found. */
  readonly within: readonly string[]
  /** One for each project that did not answer. */
  readonly silent: readonly Wording[]
}

type Told = { readonly project: string; readonly found: FoundHere }

const isTold = (one: FoundIn): one is Told => one.found !== null

/** An address is found like words are, so that `harbour/51` leads there as well. */
const wordsOf = (asked: string): readonly string[] =>
  asked
    .toLowerCase()
    .split(/[\s/]+/)
    .filter((word) => word !== '')

const bare = (name: string): string => name.replaceAll(/[^\p{L}\d]+/gu, '')

/**
 * Of an account only its whole name counts, for a piece of it would find all that is in it. A project
 * is found by the address of its site as well, as `harbour.example` for `harbour`.
 */
const isInName = (project: string) => (word: string) => {
  const [account, own] = project.split('/')
  const its = own ?? project
  return (
    its.includes(word) ||
    (bare(word).length > 2 && bare(its).includes(bare(word))) ||
    word.startsWith(`${its}.`) ||
    (own !== undefined && account === word)
  )
}

const ONE = {
  projects: 'project',
  pages: 'page',
  problems: 'problem',
  events: 'event',
  measurements: 'measurement',
  notes: 'note',
} as const satisfies Record<FoundKind, string>

const headline = ({ words }: FindAsked, kinds: FindPage['kinds']): Wording => {
  if (wordsOf(words).length === 0) return say`Find a project, a page or a problem.`
  const its = `"${words.trim()}"`
  if (kinds.length === 0) return say`Nothing has ${its} in it.`
  const each = kinds.map(({ kind, all }) => say`${Count.of(all, ONE[kind])}`)
  const [last = [], ...before] = each.toReversed()
  const all = before
    .toReversed()
    .reduce<Wording>((sum, one) => (sum.length === 0 ? one : say`${sum}, ${one}`), [])
  const isOne = kinds.length === 1 && kinds[0]?.all === 1
  const where = kinds.some(({ kind }) => kind !== 'projects')
    ? ''
    : ` in ${isOne ? 'its name' : 'their names'}`
  return say`${all.length === 0 ? last : say`${all} and ${last}`} ${isOne ? 'has' : 'have'} ${its}${where}.`
}

/** Whether only the name of this project was written. */
const isMeantBy = ({ words }: FindAsked, { project }: Told): boolean =>
  wordsOf(words).length > 0 && FindPage.within(project, words).length === 0

/** The ways into a project for whoever only wrote its name, with its problems where it has any. */
const waysInto = (asked: FindAsked, one: Told): FoundProject['ways'] => {
  if (!isMeantBy(asked, one)) return []
  const { project, found } = one
  const { all } = found.problems
  const problems = new URLSearchParams({ find: asked.words, kind: 'problems', in: project })
  return [
    { name: 'What happened', to: `/${project}/happened` },
    { name: 'What is measured', to: `/${project}/measured` },
    ...(all === 0 ? [] : [{ name: Count.of(all, 'problem'), to: `/?${problems}` }]),
  ]
}

/**
 * Whoever only wrote the name of a project means that project, and not each problem in it. They get
 * those once they ask for problems.
 */
const meantBy =
  (asked: FindAsked) =>
  (one: Told): Told & Pick<FoundProject, 'ways'> => {
    const [ways, problems] = [waysInto(asked, one), { all: 0, first: [] }]
    return isMeantBy(asked, one) && asked.kind !== 'problems'
      ? { ...one, ways, found: { ...one.found, problems } }
      : { ...one, ways }
  }

const costOf = ({ rate }: FoundHere['problems']['first'][number]): number =>
  rate.errors / rate.during

/** How soon it asks something of somebody: now, at some time, or never. */
const asksOf = ({ mark, presses }: Thing): number =>
  mark === 'needs a person' ? 1 + Number(presses) : 0

/** The number itself first, after it what needs somebody now, and then what waiting for costs most. */
const problemsIn = (told: readonly Told[], words: readonly string[], clock: Clock, most: number) =>
  told
    .flatMap(({ project, found }) =>
      found.problems.first.map((problem) => {
        // It is only shown the way: what can be done about it is on its own page.
        const { choices: _, ...thing } = Thing.whole({ project, problem }, clock)
        return { problem, thing: { ...thing, presses: Pressing.problem(problem) } }
      }),
    )
    .toSorted((one, other) => {
      const isIt = ({ problem }: typeof one) => Number(words.includes(String(problem.number)))
      return (
        isIt(other) - isIt(one) ||
        asksOf(other.thing) - asksOf(one.thing) ||
        costOf(other.problem) - costOf(one.problem)
      )
    })
    .slice(0, most)
    .map(({ thing }) => thing)

const pathOf = (path: string): string =>
  decodeURIComponent(path.replaceAll(/%(?![\da-f]{2})/gi, '%25'))

/** A project that is younger than those days is not told of as if it had all of them. */
const overDays = (since: number | null, clock: Clock): Wording =>
  since !== null && clock.now - since < EventsFound.days * DAY
    ? say`since ${clock.day(since)}`
    : say`in ${Count.inDigits(EventsFound.days)} days`

const eventIn = (project: string, one: EventFound, over: Wording): FoundEvent => {
  const { name, count } = one
  const often = say`${Count.of(count, 'time')} ${over}`
  if (one.is !== 'event') {
    const at = `${project}/happened/${encodeURIComponent(name)}`
    return { project, at, is: one.is, name, words: null, says: often }
  }
  const { event } = one
  const [own, at] = [event.join(' '), `${project}/happened/${addressOf(event)}`]
  const [category, action, page] = event
  if (category === 'visit' && action === 'page' && page !== undefined) {
    const path = pathOf(page)
    return {
      project,
      at,
      is: 'page',
      name: name === own ? PageName.alone({ names: [], groups: [] })(path) : name,
      words: path,
      says: say`${Count.of(count, 'visit')} ${over}`,
    }
  }
  return {
    project,
    at,
    is: 'event',
    name: capital(name),
    words: name === own ? null : own,
    says: often,
  }
}

/** The nearest names first, and of those the most frequent. */
const eventsIn = (
  told: readonly Told[],
  kind: 'pages' | 'events',
  most: number,
  clock: Clock,
): readonly FoundEvent[] =>
  told
    .flatMap(({ project, found }) =>
      found[kind].first.map((one) => ({ project, one, over: overDays(found.since, clock) })),
    )
    .toSorted((a, b) => a.one.far - b.one.far || b.one.count - a.one.count)
    .slice(0, most)
    .map(({ project, one, over }) => eventIn(project, one, over))

const measurementsIn = (told: readonly Told[], most: number): readonly FoundEvent[] =>
  told
    .flatMap(({ project, found }) => found.measurements.first.map((one) => ({ project, one })))
    .slice(0, most)
    .map(({ project, one }) => {
      const { latest, path, unit } = one
      return {
        project,
        at: `${project}/measured/${path}`,
        is: 'measurement',
        name: MeasurementTold.nameOf(one),
        words: null,
        says:
          latest === null
            ? say`no round counts yet`
            : say`${Amount.beside(latest.measured, latest.budget, unit)}, ${MeasurementTold.stands(one)}`,
      }
    })

/** The last one first, whichever project it is of. */
const notesIn = (told: readonly Told[], most: number, clock: Clock): readonly FoundEvent[] =>
  told
    .flatMap(({ project, found }) => found.notes.first.map((note) => ({ project, note })))
    .toSorted((one, other) => other.note.at - one.note.at)
    .slice(0, most)
    .map(({ project, note }) => {
      const { to, title, kind, day } = NoteTold.of(project, note, clock)
      return {
        project,
        at: to.slice(1),
        is: 'note',
        name: title,
        words: null,
        says: say`${kind === null ? day : `${kind}, ${day}`}`,
      }
    })

export const FindPage = {
  kinds: KINDS,

  /** How many of each kind have to be asked for. */
  mostOf: ({ kind }: FindAsked): number => (kind === null ? MOST : MOST_OF_ONE),

  /** The words that something within a project has to have, when these are asked for. */
  within: (project: string, asked: string): readonly string[] => {
    const isIn = isInName(project)
    return wordsOf(asked).filter((word) => !isIn(word))
  },

  of: (asked: FindAsked, answers: readonly FoundIn[], clock: Clock): FindPage => {
    const words = wordsOf(asked.words)
    const [told, most] = [answers.filter(isTold).map(meantBy(asked)), FindPage.mostOf(asked)]
    const named = told.filter(({ project }) => words.length === 0 || words.some(isInName(project)))
    const countOf = ({ project, found }: Told, kind: FoundKind): number => {
      if (kind === 'projects') return Number(named.some((one) => one.project === project))
      // Without a word there is nothing to go by, but for which projects there are.
      return words.length === 0 ? 0 : found[kind].all
    }
    const its = told.filter(({ project }) => asked.project === null || project === asked.project)
    const isIt = its.some(({ found }) =>
      found.problems.first.some(({ number }) => words.includes(String(number))),
    )
    const kinds = (isIt ? (['problems', ...KINDS] as const) : KINDS)
      .filter((kind, nth, all) => all.indexOf(kind) === nth)
      .map((kind) => ({ kind, all: its.reduce((sum, one) => sum + countOf(one, kind), 0) }))
      .filter(({ all }) => all > 0)

    const has = (kind: FoundKind): boolean =>
      words.length > 0 && (asked.kind === null || asked.kind === kind)
    const isNearly = kinds.length === 0
    const nearly = Alike.to(words.join(''), told, ({ project }) => [
      project.slice(project.indexOf('/') + 1),
    ])
    const projects = isNearly ? nearly : its.filter((one) => named.includes(one))
    return {
      asked,
      words,
      says: headline(asked, kinds),
      isNearly,
      projects: (asked.kind === null || asked.kind === 'projects' ? projects : []).map(
        ({ project, found, ways }) => ({
          project,
          says: Handover.lastCame(found, clock),
          ways,
        }),
      ),
      pages: has('pages') ? eventsIn(its, 'pages', most, clock) : [],
      problems: has('problems') ? problemsIn(its, words, clock, most) : [],
      events: has('events') ? eventsIn(its, 'events', most, clock) : [],
      measurements: has('measurements') ? measurementsIn(its, most) : [],
      notes: has('notes') ? notesIn(its, most, clock) : [],
      kinds,
      within: told
        .filter((one) => KINDS.some((kind) => countOf(one, kind) > 0))
        .map(({ project }) => project),
      silent: answers
        .filter((one) => !isTold(one))
        .map(({ project }) => Handover.didNotAnswer(project)),
    }
  },
} as const
