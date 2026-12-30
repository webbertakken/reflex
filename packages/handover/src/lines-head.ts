import { Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { CountedAmong } from './lines-among.ts'
import { WITHIN, type LinesAsked, type LinesTime, type Within } from './lines-asked.ts'

const MOST_SOURCES = 50

/** Lines are kept by the day of UTC, whose noon is in the same day for nearly everybody. */
export const HALF_A_DAY = 12 * 3_600_000

/** What stands in an address, in its order. */
export type LinesQuery = readonly (readonly [name: string, value: string])[]

export const LinesQuery = {
  written: (query: LinesQuery): string => {
    const words = new URLSearchParams(query.map(([name, value]) => [name, value])).toString()
    return `?${words}`
  },

  without: (query: LinesQuery, ...names: readonly string[]): LinesQuery =>
    query.filter(([name]) => !names.includes(name)),

  /** With this in the place of whatever it had by that name. */
  withOne: (query: LinesQuery, name: string, value: string): LinesQuery => [
    ...LinesQuery.without(query, name),
    [name, value],
  ],
} as const

/** A choice that is made or not, and where it is turned round. */
export type Tick<Name extends string = string> = {
  readonly name: Name
  /** The same, without what all of them begin with. */
  readonly says: string
  readonly came: number
  readonly isOn: boolean
  readonly to: string
  /** As in `silent for 5 hours`, for a source that never was for so long. */
  readonly silent?: string
}

/** Sources that stand together, under what they are called. */
export type SourceGroup = {
  readonly called: string
  /** Whether they are folded away until somebody asks for them. */
  readonly folds: boolean
  readonly ticks: readonly Tick[]
}

/** A project that can be read, or all of them. */
export type Scope = {
  readonly says: string
  /** How many faults are open there, or null when it does not answer. */
  readonly open: number | null
  readonly isOn: boolean
  readonly to: string
}

export type Column = {
  readonly error: number
  readonly warn: number
  readonly rest: number
  /** What it counts, as in `03:15: 2 errors, 1 warning, 40 others`. */
  readonly says: string
  readonly to: string
}

/** What stands around faults and lines, whichever of them a page is about. */
export type LinesHead = {
  /** Null for all of them. */
  readonly project: string | null
  /** As in `harbour` and `all projects`. */
  readonly whose: string
  /** What can be read in its place, the most open faults first. Empty when there is but one. */
  readonly scopes: readonly Scope[]
  /** Which projects do not answer, in a sentence. */
  readonly silent: string | null
  /** As in `the last 24 hours`. */
  readonly time: string
  /** As in `in the last 24 hours` and `from 08:00 to 09:00`. */
  readonly during: string
  readonly times: readonly { readonly name: Within; readonly isOn: boolean; readonly to: string }[]
  /** Where the other list is, of lines or of errors, with all that it can be asked as well. */
  readonly otherList: string
  /** The address of the list, which is where another choice leads. */
  readonly list: string
  readonly words: string
  /** What else is asked for, for a form that asks for other words. */
  readonly rest: LinesQuery
  readonly chips: readonly { readonly says: string; readonly to: string }[]
  readonly columns: readonly Column[]
  readonly edges: readonly string[]
  readonly levels: readonly Tick<Level>[]
  readonly sources: readonly SourceGroup[]
  readonly quieter: string | null
  /** What a reader has to know of the columns and the counts, a sentence each. */
  readonly notes: readonly string[]
  readonly open: number
  /** The question as it was asked. */
  readonly query: string
}

/** Which project a page is about. */
export type LinesWhose = {
  /** Null for all of them. */
  readonly project: string | null
  /** All that can be read, with how many faults are open there. */
  readonly projects: readonly { readonly name: string; readonly open: number | null }[]
}

/** What a page of lines or of faults is made from. */
export type LinesSetting = LinesWhose & {
  /** Which of the two lists it belongs to. */
  readonly list: 'errors' | 'logs'
  readonly asked: LinesAsked
  readonly time: LinesTime
  readonly query: LinesQuery
  readonly clock: Clock
}

const CALLED: Readonly<Record<string, string>> = {
  from: 'source',
  'not-from': 'not source',
}

/** From one moment to another, with the day of each unless that is clear. */
export const fromTo = (since: number, until: number, clock: Clock): string => {
  const [from, to, today] = [since, until, clock.now].map(clock.day)
  const isToday = from === to && to === today
  return `${(isToday ? clock.time : clock.hour)(since)} to ${(from === to ? clock.time : clock.hour)(until)}`
}

/** Every choice beside the free words and the time, each with the question that is without it. */
const chipsOf = (query: LinesQuery, list: string): LinesHead['chips'] =>
  query.flatMap(([name, value], at) => {
    const isField = name === 'field' || name === 'not-field'
    const called = CALLED[name]
    if (!isField && called === undefined) return []

    const [field = '', ...rest] = value.split(':')
    const says = isField
      ? `${name === 'field' ? '' : 'not '}${field}: ${rest.join(':')}`
      : `${called}: ${value}`
    return [{ says, to: list + LinesQuery.written(query.filter((_, other) => other !== at)) }]
  })

/** The name of a source without that of its project, which stands above all of them. */
export const shortSource = (project: string, name: string): string => {
  const own = `${project.split('/').at(-1)}-`
  return name.startsWith(own) && name.length > own.length ? name.slice(own.length) : name
}

/** The same in a sentence, with its project where it is about more than one. */
export const sourceCalled = (
  { project, name }: { readonly project: string; readonly name: string },
  isOfAll: boolean,
): string => `${shortSource(project, name)}${isOfAll ? ` of ${project}` : ''}`

/** What lines are found by and not counted by: docs/specs/004-interface-design/pages.md, "The page of errors". */
const NOT_COUNTED: ReadonlySet<string> = new Set(['words', 'field', 'not-field'])

/** Where a list is, of one project or of all of them. */
export const listAt = (project: string | null, list: LinesSetting['list']): string =>
  `/${project ?? '_'}/${list}`

/** All that can be read there. A source of one project is none of another, so that is asked no more. */
const scopesOf = ({ project, projects, list, query }: LinesSetting): readonly Scope[] => {
  if (projects.length < 2) return []

  const { written, without } = LinesQuery
  const asked = written(without(query, 'from', 'not-from', 'field', 'not-field', 'olderThan'))
  const all = projects.reduce((sum, { open }) => sum + (open ?? 0), 0)
  return [
    { says: 'All projects', open: all, isOn: project === null, to: listAt(null, list) + asked },
    ...projects
      .toSorted((one, other) => (other.open ?? 0) - (one.open ?? 0))
      .map(({ name, open }) => ({
        says: name,
        open,
        isOn: name === project,
        to: listAt(name, list) + asked,
      })),
  ]
}

type TickAt = Tick & { readonly project: string; readonly isLasting: boolean }

/** Those of one project by whether they are there to stay, and those of all by their project. */
const groupsOf = (project: string | null, ticks: readonly TickAt[]): readonly SourceGroup[] => {
  if (project === null) {
    return [...Map.groupBy(ticks, (one) => one.project)].map(([called, some]) => ({
      called,
      folds: false,
      ticks: some,
    }))
  }
  const lasting = ticks.filter(({ isLasting }) => isLasting)
  const passing = ticks.filter(({ isLasting }) => !isLasting)
  const groups =
    lasting.length === 0
      ? [{ called: 'Sources', folds: false, ticks: passing }]
      : [
          { called: 'Sources', folds: false, ticks: lasting },
          { called: `${passing.length} passing`, folds: true, ticks: passing },
        ]
  return groups.filter((group) => group.ticks.length > 0)
}

const ticked = (some: readonly Tick[]): string =>
  some
    .map(
      ({ name, came, isOn, silent }) =>
        `${name} ${Count.inDigits(came)}${isOn ? ' (asked for)' : ''}${silent === undefined ? '' : ` (${silent})`}`,
    )
    .join(', ')

/** Where a longer time is read, for whoever found nothing in this one. */
export type Longer = { readonly says: string; readonly to: string }

export const LinesHead = {
  longer: ({ times }: LinesHead): Longer | null => {
    const nth = times.findIndex(({ isOn }) => isOn)
    const next = nth === -1 ? undefined : times[nth + 1]
    return next === undefined
      ? null
      : { says: `Look in the last ${WITHIN[next.name].says}`, to: next.to }
  },

  of: (setting: LinesSetting, usual: readonly Level[], counted: CountedAmong): LinesHead => {
    const { project, asked, time, query, clock } = setting
    const list = listAt(project, setting.list)
    const { written, without, withOne } = LinesQuery
    const chosen = asked.levels.length === 0 ? usual : asked.levels
    const sources = counted.sources.map(
      ({ project: its, came, isLasting, silent, name }): TickAt => {
        const isOn = asked.from.includes(name)
        const to = isOn
          ? query.filter(([key, value]) => !(key === 'from' && value === name))
          : [...query, ['from', name] as const]
        const says = shortSource(its, name)
        const all = { project: its, name, says, came, isOn, isLasting, to: list + written(to) }
        return silent === undefined ? all : { ...all, silent }
      },
    )
    const listed = sources.slice(0, MOST_SOURCES)
    const others = sources.length - listed.length
    const range =
      time.within === null
        ? fromTo(time.since, Math.min(asked.until ?? clock.now, clock.now), clock)
        : null
    const at = (nth: number): number => time.since + nth * time.stretch
    const isShort = time.stretch * time.many <= 86_400_000
    const said = (moment: number): string => (isShort ? clock.time(moment) : clock.moment(moment))

    return {
      project,
      whose: project ?? 'all projects',
      scopes: scopesOf(setting),
      silent:
        counted.silent.length === 0
          ? null
          : `No answer from ${counted.silent.join(', ')}, so nothing there is counted.`,
      time: time.within === null ? String(range) : `the last ${WITHIN[time.within].says}`,
      during:
        time.within === null ? `from ${String(range)}` : `in the last ${WITHIN[time.within].says}`,
      times: (['15m', '1h', '24h', '7d', '30d'] as const).map((name) => ({
        name,
        isOn: time.within === name,
        to: written(withOne(without(query, 'since', 'until'), 'within', name)),
      })),
      list,
      otherList:
        setting.list === 'logs'
          ? listAt(project, 'errors') +
            written(without(query, 'field', 'not-field', 'most', 'level'))
          : listAt(project, 'logs') + written(without(query, 'order', 'all')),
      words: asked.words ?? '',
      rest: without(query, 'words'),
      chips: [
        ...(range === null
          ? []
          : [{ says: range, to: list + written(without(query, 'since', 'until')) }]),
        ...chipsOf(query, list),
      ],
      columns: counted.strip.map(({ error, warn, info, debug }, nth) => ({
        error,
        warn,
        rest: info + debug,
        says: `${isShort ? clock.time(at(nth)) : clock.hour(at(nth))}: ${Count.of(error, 'error')}, ${Count.of(warn, 'warning')}, ${Count.of(info + debug, 'other')}`,
        to: written([
          ...without(query, 'within', 'since', 'until'),
          ['since', new Date(at(nth)).toISOString()],
          ['until', new Date(at(nth + 1)).toISOString()],
        ]),
      })),
      edges: [0, 1, 2, 3].map((nth) => said(at(Math.floor((nth * time.many) / 4)))),
      levels: Level.all.toReversed().map((name) => {
        const isOn = chosen.includes(name)
        const some = isOn ? chosen.filter((one) => one !== name) : [...chosen, name]
        const to =
          some.length === 0 ? without(query, 'level') : withOne(query, 'level', some.join(','))
        return { name, says: name, came: counted.levels[name], isOn, to: list + written(to) }
      }),
      sources: groupsOf(project, listed),
      quieter: others === 0 ? null : `${Count.of(others, 'quieter source')} not listed`,
      notes: [
        ...(counted.oldestDay === null || time.since >= counted.oldestDay
          ? []
          : [`There are lines since ${clock.day(counted.oldestDay + HALF_A_DAY)}.`]),
        ...(query.some(([name]) => NOT_COUNTED.has(name))
          ? ['The columns and the counts are of all lines, whatever stands in them.']
          : []),
      ],
      open: counted.open,
      query: written(query),
    }
  },

  /** What of it an agent reads: which lines are meant, and how many there are of each kind. */
  text: ({
    scopes,
    silent,
    levels,
    sources,
    quieter,
    notes,
    chips,
    words,
  }: LinesHead): readonly string[] => [
    `- levels: ${ticked(levels)}`,
    ...sources.map(
      ({ called, ticks }) => `- ${called === 'Sources' ? 'sources' : called}: ${ticked(ticks)}`,
    ),
    ...(quieter === null ? [] : [`- ${quieter}`]),
    ...chips.map(({ says }) => `- only ${says}`),
    ...(words === '' ? [] : [`- only with these words: ${words}`]),
    ...notes.map((note) => `- ${note}`),
    ...(silent === null ? [] : [`- ${silent}`]),
    ...(scopes.length === 0
      ? []
      : [
          `- open faults by project: ${scopes
            .slice(1)
            .map(
              ({ says, open }) =>
                `${says} ${open === null ? 'does not answer' : Count.inDigits(open)}`,
            )
            .join(', ')}`,
        ]),
  ],
} as const
