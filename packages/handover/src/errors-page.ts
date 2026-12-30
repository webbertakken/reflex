import { FaultWords, type Level } from '@reflex/lines'
import { Count } from './count.ts'
import { FaultStanding, type ProblemOfFault } from './fault-standing.ts'
import { GoingWrong } from './going-wrong.ts'
import { LinesAmong, type FaultsAt, type LinesAt } from './lines-among.ts'
import type { FaultsLookedFor } from './lines-asked.ts'
import { LinesHead, LinesQuery, listAt, shortSource, type LinesSetting } from './lines-head.ts'
import { State } from './state.ts'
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
  readonly arose: string
  /** The one that wrote it, or how many. */
  readonly source: string
  readonly times: number
  readonly course: readonly number[]
  readonly last: string
  readonly first: string
  readonly to: string
}

export type ErrorsPage = LinesHead & {
  /** Whether anything goes wrong now. */
  readonly now: GoingWrong
  readonly faults: readonly FaultRow[]
  /** How many there are besides those that are shown. */
  readonly more: string | null
  readonly none: string | null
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
    const head = LinesHead.of(setting, GRAVE, LinesAmong.counted(all.counted, time.many))
    const { faults, many } = LinesAmong.faults(all.found, asked.order, ErrorsPage.most)
    const more = many - faults.length
    const isNarrowed = head.words !== '' || head.chips.length > 0 || asked.levels.length > 0
    return {
      ...head,
      now: GoingWrong.of(
        {
          faults,
          whose: head.whose,
          time: head.time,
          isNarrowed: isNarrowed || asked.until !== null,
        },
        clock,
      ),
      faults: faults.map((fault) => {
        const [source, ...others] = fault.sources
        const problem = FaultStanding.problem(fault, fault.project)
        return {
          number: fault.number,
          project: head.project === null ? fault.project : null,
          level: fault.level,
          state: FaultStanding.word(fault),
          isUsual: problem === null && fault.state === 'ongoing',
          isYours: fault.problem !== null && ASKING.has(State.of(fault.problem)),
          problem,
          words:
            problem === null
              ? FaultWords.parts(fault.words)
              : [{ text: problem.says, isBlank: false }],
          arose: fault.arose,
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
      }),
      more: more === 0 ? null : `${Count.of(more, 'more fault')}. Look for fewer to see them.`,
      none:
        faults.length > 0
          ? null
          : isNarrowed
            ? `Nothing in ${head.time} is like that.`
            : `Nothing went wrong in ${head.whose} in ${head.time}.`,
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
      `Errors in ${page.whose}, ${page.time}.`,
      '',
      `${Count.of(page.open, 'fault')} ${page.open === 1 ? 'is' : 'are'} open. A fault is what warnings and errors have in common that say the same.`,
      '',
      ...LinesHead.text(page),
      '',
      ...(page.none === null ? [] : [page.none]),
      ...page.faults.map(
        ({ number, problem, project, level, state, words, arose, source, times, last, first }) =>
          `- ${project === null ? '' : `${project} `}${problem === null ? number : `problem ${problem.number}`} ${level}, ${state.toLowerCase()}: \`${words.map(({ text }) => text).join('')}\` at ${arose}, from ${source}: ${Count.of(times, 'time')}, last ${last}, first ${first}`,
      ),
      ...(page.more === null ? [] : [page.more]),
      '',
      `Read one with its lines at \`/${page.project ?? 'project'}/errors/\` and its number.`,
      'Ask for others by `within` (15m, 1h, 24h, 7d, 30d) or `since` and `until`, `level`, `from`, `not-from`,',
      '`words`, `order` (last, most, newest) and `all=yes` for those that are resolved or ignored.',
      '',
    ].join('\n'),
} as const
