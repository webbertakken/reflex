import type { LinesCounted } from '@reflex/ledger'
import { Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { WITHIN, type LinesAsked, type LinesTime, type Within } from './lines-asked.ts'

const MOST_SOURCES = 50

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
  readonly project: string
  /** As in `the last 24 hours`. */
  readonly time: string
  readonly times: readonly { readonly name: Within; readonly isOn: boolean; readonly to: string }[]
  /** The address of the list, which is where another choice leads. */
  readonly list: string
  readonly words: string
  /** What else is asked for, for a form that asks for other words. */
  readonly rest: LinesQuery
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

/** What a page of lines or of faults is made from. */
export type LinesSetting = {
  readonly project: string
  /** The address of the list. */
  readonly list: string
  readonly asked: LinesAsked
  readonly time: LinesTime
  readonly query: LinesQuery
  readonly clock: Clock
}

const CALLED: Readonly<Record<string, string>> = {
  from: 'source',
  'not-from': 'not source',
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

const ticked = (some: readonly Tick[]): string =>
  some
    .map(({ name, came, isOn }) => `${name} ${Count.inDigits(came)}${isOn ? ' (asked for)' : ''}`)
    .join(', ')

export const LinesHead = {
  of: (
    { project, list, asked, time, query, clock }: LinesSetting,
    usual: readonly Level[],
    counted: LinesCounted,
  ): LinesHead => {
    const { written, without, withOne } = LinesQuery
    const chosen = asked.levels.length === 0 ? usual : asked.levels
    const sources = counted.sources.map(({ name, came, isLasting }) => {
      const isOn = asked.from.includes(name)
      const to = isOn
        ? query.filter(([key, value]) => !(key === 'from' && value === name))
        : [...query, ['from', name] as const]
      const says = shortSource(project, name)
      return { name, says, came, isOn, isLasting, to: list + written(to) }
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
        to: written(withOne(without(query, 'since', 'until'), 'within', name)),
      })),
      list,
      words: asked.words ?? '',
      rest: without(query, 'words'),
      chips: chipsOf(query, list),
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
      sources: listed.filter(({ isLasting }) => isLasting || !hasLasting),
      passing: hasLasting ? listed.filter(({ isLasting }) => !isLasting) : [],
      quieter: others === 0 ? null : `${Count.of(others, 'quieter source')} not listed`,
      open: counted.open,
      query: written(query),
    }
  },

  /** What of it an agent reads: which lines are meant, and how many there are of each kind. */
  text: ({ levels, sources, passing, quieter, chips, words }: LinesHead): readonly string[] => {
    const all = [...sources, ...passing]
    return [
      `- levels: ${ticked(levels)}`,
      ...(all.length === 0 ? [] : [`- sources: ${ticked(all)}`]),
      ...(quieter === null ? [] : [`- ${quieter}`]),
      ...chips.map(({ says }) => `- only ${says}`),
      ...(words === '' ? [] : [`- only with these words: ${words}`]),
    ]
  },
} as const
