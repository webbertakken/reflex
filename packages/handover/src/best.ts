import type { ProblemInNews } from '@reflex/ledger'
import type { Choice } from './choice.ts'
import { Harm } from './harm.ts'
import type { RoundsLine } from './rounds-line.ts'

/** The name of the best choice, and why it is that. */
type Pick = readonly [name: Choice['name'], because: string]

const BY_HARM: Readonly<Record<Harm['is'], readonly Pick[]>> = {
  'goes on': [['repair', 'it goes on']],
  stopped: [
    ['close', 'it stopped'],
    ['later', 'it stopped, and moves up by itself once it goes on'],
  ],
  'now and then': [['repair', 'it came more than once']],
  once: [
    ['close', 'it came once'],
    ['later', 'it came once, and moves up by itself once it goes on'],
  ],
}

/** What is over its budget now and then may have been measured on a busy machine. */
const byRounds = (line: RoundsLine | undefined): readonly Pick[] => {
  if (line === undefined) return []
  const rounds = line.dots.filter(({ stands }) => stands !== 'apart')
  const over = rounds.filter(({ stands }) => stands === 'over').length
  return 2 * over >= rounds.length
    ? [['repair', 'it is over in most of its rounds']]
    : [['later', 'it is within its budget in most of its rounds']]
}

/** Which choice is best: docs/specs/004-interface-design/parts.md, "A choice". */
export const Best = {
  /** Marks the best of these choices of a problem, which is the first that can be chosen. */
  among: (
    choices: readonly Choice[],
    problem: ProblemInNews,
    line?: RoundsLine,
  ): readonly Choice[] => {
    const picks = problem.measured ? byRounds(line) : BY_HARM[Harm.of(problem).is]
    const [best] = picks.filter(([name]) => choices.some((choice) => choice.name === name))
    return choices.map((choice) =>
      choice.name === best?.[0] ? { ...choice, because: best[1] } : choice,
    )
  },
} as const
