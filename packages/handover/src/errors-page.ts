import { FaultWords, type Level } from '@reflex/lines'
import { Count } from './count.ts'
import { FaultStanding, type ProblemOfFault } from './fault-standing.ts'
import { GoingWrong } from './going-wrong.ts'
import { LinesAmong, type FaultsAt, type LinesAt } from './lines-among.ts'
import type { FaultsLookedFor } from './lines-asked.ts'
import {
  LinesHead,
  LinesQuery,
  listAt,
  shortSource,
  type LinesSetting,
  type Longer,
} from './lines-head.ts'
import { State } from './state.ts'
import { StillComing, type LinesNow } from './still-coming.ts'
import { Wording } from './wording.ts'

/** Which are ticked while nobody chose any. */
const GRAVE = ['error', 'warn'] as const satisfies readonly Level[]

export type FaultRow = {
  readonly number: number
  /** At which project it is, where there is more than one. */
  readonly project: string | null
  readonly level: Level
  /** How it stands, in a word. */
  readonly state: string
  /** Whether that word is worth a look, for most of them are ongoing. */
  readonly isUsual: boolean
  /** Whether that word asks for this person. */
  readonly isYours: boolean
  /** The problem that it is. Then its row says what that says, and leads there. */
  readonly problem: ProblemOfFault | null
  readonly words: ReturnType<typeof FaultWords.parts>
  /** Where it arose, or null where its words begin with that, or where it is what wrote it. */
  readonly arose: string | null
  /** The one that wrote it, or how many. */
  readonly source: string
  readonly times: number
  readonly course: readonly number[]
  readonly last: string
  readonly first: string
  readonly to: string
}

/** The faults of one level, under how many of them differ. */
export type FaultsOfLevel = {
  readonly level: Level
  /** As in `25 errors that differ`. */
  readonly says: string
  readonly faults: readonly FaultRow[]
}

export type ErrorsPage = LinesHead & {
  /** Whether anything goes wrong now. */
  readonly now: LinesNow
  /** The errors, and after them the warnings. */
  readonly groups: readonly FaultsOfLevel[]
  /** How many there are besides those that are shown. */
  readonly more: string | null
  /** Where to look when nothing went wrong: the next longer time. */
  readonly longer: Longer | null
  readonly orders: readonly { readonly says: string; readonly isOn: boolean; readonly to: string }[]
  readonly all: { readonly isOn: boolean; readonly to: string }
}

/** The states of a problem in which somebody has to say what becomes of it. */
const ASKING: ReadonlySet<State> = new Set(['new', 'back', 'asking', 'stopped'])

const ORDERS = [
  ['last', 'Last seen'],
  ['most', 'Most lines'],
  ['newest', 'Newest'],
] as const

/** As in `[berths] no room`, which arose at `berths`. */
const beginsWith = (words: string, arose: string): boolean =>
  words.startsWith(`[${arose}]`) || words.startsWith(arose)

const namesOf = { error: 'error', warn: 'warning' } as const

/** What goes wrong in a project, by its log lines: docs/specs/004-interface-design/pages.md. */
export const ErrorsPage = {
  /** The levels that it is about while nobody chose any. */
  usual: GRAVE,

  /** How many faults it shows. */
  most: 200,

  of: (
    setting: LinesSetting & { readonly asked: FaultsLookedFor },
    all: { readonly counted: readonly LinesAt[]; readonly found: readonly FaultsAt[] },
  ): ErrorsPage => {
    const { asked, query, time, clock } = setting
    const { written, without, withOne } = LinesQuery
    const counted = LinesAmong.counted(all.counted, time.many)
    const head = LinesHead.of(setting, GRAVE, counted)
    const { faults, many, errors } = LinesAmong.faults(all.found, asked.order, ErrorsPage.most)
    // The first sentence says it once then, for on every row it would tell none from another.
    const isAllNew = GoingWrong.isAllNew(faults)
    const more = many - faults.length
    const errorsShown = faults.filter(({ level }) => level === 'error').length
    const rows = faults.map((fault) => {
      const [source, ...others] = fault.sources
      const problem = FaultStanding.problem(fault, fault.project)
      return {
        number: fault.number,
        project: head.project === null ? fault.project : null,
        level: fault.level,
        state: FaultStanding.word(fault),
        isUsual: problem === null && (isAllNew || fault.state === 'ongoing'),
        isYours: fault.problem !== null && ASKING.has(State.of(fault.problem)),
        problem,
        words:
          problem === null
            ? FaultWords.parts(fault.words)
            : [{ text: problem.says, isBlank: false }],
        arose:
          beginsWith(fault.words, fault.arose) || fault.arose === source?.name ? null : fault.arose,
        source:
          others.length === 0
            ? shortSource(fault.project, source?.name ?? '')
            : Count.of(fault.sources.length, 'source'),
        times: fault.times,
        course: fault.course,
        last: clock.ago(fault.last),
        first: clock.ago(fault.first),
        to: problem?.to ?? `${listAt(fault.project, 'errors')}/${fault.number}${written(query)}`,
      }
    })
    const isNarrowed =
      head.words !== '' || head.chips.length > 0 || asked.levels.length > 0 || asked.until !== null
    return {
      ...head,
      now:
        counted.lastLine === null && !isNarrowed
          ? StillComing.never(head.project)
          : GoingWrong.of(
              {
                faults,
                besides: { errors: errors - errorsShown, warnings: more - (errors - errorsShown) },
                whose: head.whose,
                time: head.time,
                isNarrowed,
              },
              clock,
            ),
      groups: GRAVE.flatMap((level) => {
        const those = rows.filter((row) => row.level === level)
        const differ = level === 'error' ? errors : many - errors
        const says =
          differ === 1 ? `One ${namesOf[level]}` : `${Count.of(differ, namesOf[level])} that differ`
        return those.length === 0 ? [] : [{ level, says, faults: those }]
      }),
      more: more === 0 ? null : `${Count.of(more, 'more fault')}. Look for fewer to see them.`,
      longer: faults.length > 0 ? null : LinesHead.longer(head),
      orders: ORDERS.map(([name, says]) => ({
        says,
        isOn: asked.order === name,
        to: written(withOne(query, 'order', name)),
      })),
      all: {
        isOn: asked.withAll,
        to: written(asked.withAll ? without(query, 'all') : withOne(query, 'all', 'yes')),
      },
    }
  },

  /** The same for an agent. */
  text: (page: ErrorsPage): string =>
    [
      `# ${Wording.text(page.now.says)}`,
      '',
      page.now.below,
      '',
      ...(page.now.awaits ? ['## To begin with it', '', page.now.awaits.words, ''] : []),
      `Errors in ${page.whose}, ${page.time}.`,
      '',
      `${Count.of(page.open, 'fault')} ${page.open === 1 ? 'is' : 'are'} open. A fault is what warnings and errors have in common that say the same.`,
      '',
      ...LinesHead.text(page),
      '',
      ...(page.longer === null ? [] : [`${page.longer.says}: ${page.longer.to}`]),
      ...page.groups.flatMap(({ says, faults }) => [
        '',
        `## ${says}`,
        '',
        ...faults.map(
          ({ number, problem, project, level, state, words, arose, source, times, last, first }) =>
            `- ${project === null ? '' : `${project} `}${problem === null ? number : `problem ${problem.number}`} ${level}, ${state.toLowerCase()}: \`${words.map(({ text }) => text).join('')}\`${arose === null ? '' : ` at ${arose}`}, from ${source}: ${Count.of(times, 'time')}, last ${last}, first ${first}`,
        ),
      ]),
      ...(page.more === null ? [] : ['', page.more]),
      '',
      `Read one with its lines at \`/${page.project ?? 'project'}/errors/\` and its number.`,
      'Ask for others by `within` (15m, 1h, 24h, 7d, 30d) or `since` and `until`, `level`, `from`, `not-from`,',
      '`words`, `order` (last, most, newest) and `all=yes` for those that are resolved or ignored.',
      '',
    ].join('\n'),
} as const
