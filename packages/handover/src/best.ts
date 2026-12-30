import type { ProblemInNews } from '@reflex/ledger'
import type { Choice } from './choice.ts'
import { Harm } from './harm.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredWords } from './measured-words.ts'

/** The name of the best choice, and why it is that. */
type Pick = readonly [name: Choice['name'], because: string]

const BY_HARM: Readonly<Record<Harm['is'], readonly Pick[]>> = {
  'goes on': [['repair', 'it goes on']],
  'comes and goes': [['repair', 'it comes and goes']],
  stopped: [
    ['close', 'it stopped'],
    ['later', 'it stopped'],
  ],
  'now and then': [['repair', 'it came more than once']],
  once: [['close', 'it came once']],
}

/** What is over its budget now and then may have been measured on a busy machine. */
const byRounds = (measured: NonNullable<ProblemInNews['measured']>): readonly Pick[] => {
  const spell = measured.furthest?.standing.spell
  const open = MeasuredWords.open(measured)
  if (spell === undefined || open.length === 0) return []
  const { needed, within } = MeasuredKnown.toProve(open)
  if (2 * within >= needed) return [['later', 'its last rounds were within its budget']]
  return 2 * spell.over >= spell.of
    ? [['repair', 'it is over in most of its rounds']]
    : [['later', 'it is within its budget in most of its rounds']]
}

/** Which choice is best: docs/specs/004-interface-design/parts.md, "A choice". */
export const Best = {
  /** Marks the best of these choices of a problem, which is the first that can be chosen. */
  among: (choices: readonly Choice[], problem: ProblemInNews): readonly Choice[] => {
    const picks = problem.measured ? byRounds(problem.measured) : BY_HARM[Harm.of(problem).is]
    const [best] = picks.filter(([name]) => choices.some((choice) => choice.name === name))
    return choices.map((choice) =>
      choice.name === best?.[0] ? { ...choice, because: best[1] } : choice,
    )
  },
} as const
