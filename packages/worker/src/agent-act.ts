import type { Acted, Kept, Refused } from '@reflex/ledger'
import { clause, fields, listOf, Reader, wholeNumber } from '@reflex/reading'
import type { ActOfAgent } from '@reflex/tasks'
import * as v from 'valibot'
import type { AboutTask } from './project-inside.ts'

const NAME = 'has to be 1 to 60 letters, digits, dots, dashes and underscores'
const PICK = 'has to be 0, 1 or 2'

const agent = v.pipe(v.string(NAME), v.regex(/^[\w.-]{1,60}$/, NAME))
const words = v.string('has to be a text')

const ask = v.pipe(
  fields({
    does: v.literal('ask'),
    agent,
    words,
    choices: listOf(words, 3),
    pick: wholeNumber(0, 2, PICK),
  }),
  v.transform(({ words: asked, choices, pick, ...act }) => ({
    ...act,
    question: { words: asked, choices, pick },
  })),
)

/** What an agent says of its task: docs/specs/008-tasks/tasks.md, "The way in for agents". */
export const AgentAct = {
  read: Reader.ofJson(
    v.variant(
      'does',
      [
        fields({ does: v.picklist(['take', 'alive']), agent }),
        ask,
        fields({
          does: v.literal('done'),
          agent,
          version: words,
          found: v.exactOptional(words),
          noticed: v.exactOptional(clause),
        }),
        fields({ does: v.literal('answer'), agent, words }),
        fields({ does: v.literal('give back'), agent, why: words }),
      ],
      'has to be take, alive, ask, done, answer or give back',
    ),
    () => true,
  ),

  /** Does it in the ledger of its project, or says why not. */
  carryOut: (
    kept: Pick<Kept, 'act' | 'actOnWhy'>,
    about: AboutTask,
    act: ActOfAgent,
    now: number,
  ): Acted | Refused =>
    typeof about === 'number' ? kept.act(about, act, now) : kept.actOnWhy(about, act, now),
} as const
