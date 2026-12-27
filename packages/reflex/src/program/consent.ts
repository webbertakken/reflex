import type { Cause } from '@reflex/messages'
import type { Said } from './surroundings.ts'

export type Answer = 'on' | 'off'

/** All that decides whether a tool may tell of its run. */
export type Situation = {
  readonly said: Said
  readonly cause: Cause
  readonly isPipeline: boolean
  /** What somebody answered on this machine before. */
  readonly answered: Answer | null
  /** Whether somebody can read and write where the tool runs. */
  readonly canAsk: boolean
}

/** The first rule that fits decides: docs/specs/009-sending/tool.md, "Who is asked". */
export const Consent = {
  of: ({ said, cause, isPipeline, answered, canAsk }: Situation): Answer | 'print' | 'ask' => {
    if (said !== null) return said
    if (cause === 'test') return 'off'
    if (isPipeline) return 'on'
    if (answered !== null) return answered
    return canAsk && cause === 'person' ? 'ask' : 'off'
  },

  /** Only a yes is one. */
  read: (typed: string): Answer => (/^y(?:es)?$/i.test(typed.trim()) ? 'on' : 'off'),

  /** What a file remembers, which somebody may have written by hand. */
  remembered: (text: string): Answer | null => {
    const word = text.trim()
    return word === 'on' || word === 'off' ? word : null
  },
} as const
