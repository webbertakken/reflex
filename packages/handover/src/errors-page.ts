import type { FaultPage, FaultState, LinesCounted } from '@reflex/ledger'
import { FaultWords, Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { WITHIN, type LinesAsked, type LinesTime, type Within } from './lines-asked.ts'

const MOST_SOURCES = 50

/** Which are ticked while nobody chose any. */
const GRAVE = ['error', 'warn'] as const satisfies readonly Level[]

const DIGITS = new Intl.NumberFormat('en-GB')
const digits = (count: number): string => DIGITS.format(count)

const things = (count: number, one: string, more = `${one}s`): string =>
  `${digits(count)} ${count === 1 ? one : more}`

/** A choice that is made or not, and the question that turns it round. */
export type Tick<Name extends string = string> = {
  readonly name: Name
  readonly came: number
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

export type FaultRow = {
  readonly number: number
  readonly level: Level
  readonly state: FaultState
  readonly words: ReturnType<typeof FaultWords.parts>
  readonly arose: string
  /** The one that wrote it, or how many. */
  readonly source: string
  readonly times: string
  readonly course: readonly number[]
  readonly last: string
  readonly first: string
}

/** What stands around a list of faults or lines, whichever of the two it is. */
export type LinesHead = {
  readonly project: string
  /** As in `the last 24 hours`. */
  readonly time: string
  readonly times: readonly { readonly name: Within; readonly isOn: boolean; readonly to: string }[]
  readonly words: string
  /** What else is asked for, for a form that asks for other words. */
  readonly rest: readonly (readonly [name: string, value: string])[]
  readonly chips: readonly { readonly says: string; readonly to: string }[]
  readonly columns: readonly Column[]
  readonly edges: readonly string[]
  readonly levels: readonly Tick<Level>[]
  readonly sources: readonly Tick[]
  /** Those that are no lasting ones, once there are lasting ones to tell them from. */
  readonly passing: readonly Tick[]
  readonly quieter: string | null
  readonly open: number
  /** The question as it was asked. */
  readonly query: string
}

export type ErrorsPage = LinesHead & {
  readonly faults: readonly FaultRow[]
  /** How many there are besides those that are shown. */
  readonly more: string | null
  readonly none: string | null
  readonly orders: readonly { readonly says: string; readonly isOn: boolean; readonly to: string }[]
  readonly all: { readonly isOn: boolean; readonly to: string }
}

type Query = readonly (readonly [string, string])[]

const asQuery = (query: Query): string => {
  const words = new URLSearchParams(query.map(([name, value]) => [name, value])).toString()
  return `?${words}`
}

const without = (query: Query, ...names: readonly string[]): Query =>
  query.filter(([name]) => !names.includes(name))

const withOne = (query: Query, name: string, value: string): Query => [
  ...without(query, name),
  [name, value],
]

const CALLED: Readonly<Record<string, string>> = {
  from: 'source',
  'not-from': 'not source',
}

/** Every choice beside the free words and the time, each with the question that is without it. */
const chipsOf = (query: Query): LinesHead['chips'] =>
  query.flatMap(([name, value], at) => {
    const isField = name === 'field' || name === 'not-field'
    const called = CALLED[name]
    if (!isField && called === undefined) return []

    const [field = '', ...rest] = value.split(':')
    const says = isField
      ? `${name === 'field' ? '' : 'not '}${field}: ${rest.join(':')}`
      : `${called}: ${value}`
    return [{ says, to: asQuery(query.filter((_, other) => other !== at)) }]
  })

/** The name of a source without that of its project, which stands above all of them. */
export const shortSource = (project: string, name: string): string => {
  const own = `${project.split('/').at(-1)}-`
  return name.startsWith(own) && name.length > own.length ? name.slice(own.length) : name
}

const headOf = (
  project: string,
  asked: LinesAsked,
  usual: readonly Level[],
  counted: LinesCounted,
  time: LinesTime,
  query: Query,
  clock: Clock,
): LinesHead => {
  const chosen = asked.levels.length === 0 ? usual : asked.levels
  const sources = counted.sources.map(({ name, came, isLasting }) => {
    const isOn = asked.from.includes(name)
    const to = isOn
      ? query.filter(([key, value]) => !(key === 'from' && value === name))
      : [...query, ['from', name] as const]
    return { name: shortSource(project, name), came, isOn, isLasting, to: asQuery(to) }
  })
  const listed = sources.slice(0, MOST_SOURCES)
  const hasLasting = listed.some(({ isLasting }) => isLasting)
  const others = sources.length - listed.length
  const at = (nth: number): number => time.since + nth * time.stretch
  const isShort = time.stretch * time.many <= 86_400_000
  const said = (moment: number): string => (isShort ? clock.time(moment) : clock.moment(moment))

  return {
    project,
    time:
      time.within === null
        ? `${said(time.since)} to ${said(Math.min(at(time.many), clock.now))}`
        : `the last ${WITHIN[time.within].says}`,
    times: (['15m', '1h', '24h', '7d', '30d'] as const).map((name) => ({
      name,
      isOn: time.within === name,
      to: asQuery(withOne(without(query, 'since', 'until'), 'within', name)),
    })),
    words: asked.words ?? '',
    rest: without(query, 'words'),
    chips: chipsOf(query),
    columns: counted.strip.map(({ error, warn, info, debug }, nth) => ({
      error,
      warn,
      rest: info + debug,
      says: `${said(at(nth))}: ${things(error, 'error')}, ${things(warn, 'warning')}, ${things(info + debug, 'other')}`,
      to: asQuery([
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
      return { name, came: counted.levels[name], isOn, to: asQuery(to) }
    }),
    sources: listed.filter(({ isLasting }) => isLasting || !hasLasting),
    passing: hasLasting ? listed.filter(({ isLasting }) => !isLasting) : [],
    quieter: others === 0 ? null : `${things(others, 'quieter source')} not listed`,
    open: counted.open,
    query: asQuery(query),
  }
}

const ORDERS = [
  ['last', 'Last seen'],
  ['most', 'Most lines'],
  ['newest', 'Newest'],
] as const

const ticked = (some: readonly Tick[]): string =>
  some
    .map(({ name, came, isOn }) => `${name} ${digits(came)}${isOn ? ' (asked for)' : ''}`)
    .join(', ')

/** What goes wrong in a project, by its log lines: docs/specs/004-interface-design/pages.md. */
export const ErrorsPage = {
  /** The levels that it is about while nobody chose any. */
  usual: GRAVE,

  /** How many faults it shows. */
  most: 200,

  of: (
    project: string,
    asked: LinesAsked,
    { counted, found }: { readonly counted: LinesCounted; readonly found: FaultPage },
    time: LinesTime,
    query: Query,
    clock: Clock,
  ): ErrorsPage => {
    const head = headOf(project, asked, GRAVE, counted, time, query, clock)
    const more = found.many - found.faults.length
    const isNarrowed = head.words !== '' || head.chips.length > 0 || asked.levels.length > 0
    return {
      ...head,
      faults: found.faults.map((fault) => {
        const [source, ...others] = fault.sources
        return {
          number: fault.number,
          level: fault.level,
          state: fault.state,
          words: FaultWords.parts(fault.words),
          arose: fault.arose,
          source:
            others.length === 0
              ? shortSource(project, source?.name ?? '')
              : things(fault.sources.length, 'source'),
          times: digits(fault.times),
          course: fault.course,
          last: clock.ago(fault.last),
          first: clock.ago(fault.first),
        }
      }),
      more: more === 0 ? null : `${things(more, 'more fault')}. Look for fewer to see them.`,
      none:
        found.faults.length > 0
          ? null
          : isNarrowed
            ? `Nothing in ${head.time} is like that.`
            : `Nothing went wrong in ${project} in ${head.time}.`,
      orders: ORDERS.map(([name, says]) => ({
        says,
        isOn: asked.order === name,
        to: asQuery(withOne(query, 'order', name)),
      })),
      all: {
        isOn: asked.withAll,
        to: asQuery(asked.withAll ? without(query, 'all') : withOne(query, 'all', 'yes')),
      },
    }
  },

  /** The same for an agent. */
  text: (page: ErrorsPage): string => {
    const all = [...page.sources, ...page.passing]
    return [
      `# Errors in ${page.project}, ${page.time}`,
      '',
      `${things(page.open, 'fault is', 'faults are')} open. A fault is what warnings and errors have in common that say the same.`,
      '',
      `- levels: ${ticked(page.levels)}`,
      ...(all.length === 0 ? [] : [`- sources: ${ticked(all)}`]),
      ...(page.quieter === null ? [] : [`- ${page.quieter}`]),
      ...page.chips.map(({ says }) => `- only ${says}`),
      ...(page.words === '' ? [] : [`- only with these words: ${page.words}`]),
      '',
      ...(page.none === null ? [] : [page.none]),
      ...page.faults.map(
        ({ number, level, state, words, arose, source, times, last, first }) =>
          `- ${number} ${level}, ${state}: \`${words.map(({ text }) => text).join('')}\` at ${arose}, from ${source}: ${times} times, last ${last}, first ${first}`,
      ),
      ...(page.more === null ? [] : [page.more]),
      '',
      'Ask for others by `within` (15m, 1h, 24h, 7d, 30d) or `since` and `until`, `level`, `from`, `not-from`,',
      '`words`, `order` (last, most, newest) and `all=yes` for those that are resolved or ignored.',
      '',
    ].join('\n')
  },
} as const
