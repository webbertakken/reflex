import type { Acted, Kept, Refused, ReportActed } from '@reflex/ledger'
import { clause, fields, listOf, Reader, wholeNumber } from '@reflex/reading'
import { goesWith, sentPicture, type Picture } from '@reflex/reports'
import type { ActOfAgent } from '@reflex/tasks'
import * as v from 'valibot'
import type { AboutTask } from './project-inside.ts'

const NAME = 'has to be 1 to 60 letters, digits, dots, dashes and underscores'
const PICK = 'has to be 0, 1 or 2'

const agent = v.pipe(v.string(NAME), v.regex(/^[\w.-]{1,60}$/, NAME))
const words = v.string('has to be a text')

const picture = v.exactOptional(sentPicture)

/** What an agent says, and the picture for whoever reported what it is about. */
export type AgentSays = ActOfAgent & { readonly picture?: Picture }

const NO_REPORTER = { refused: 'nobody reported it, so there is nobody to show a picture' }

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
          tell: v.exactOptional(words),
          points: v.exactOptional(wholeNumber(1, 3, 'has to be 1, 2 or 3')),
          picture,
        }),
        fields({ does: v.literal('decline'), agent, tell: words, picture }),
        fields({ does: v.literal('answer'), agent, words }),
        fields({ does: v.literal('give back'), agent, why: words }),
        fields({
          does: v.literal('join'),
          agent,
          to: goesWith,
          isNew: v.optional(v.boolean('has to be true or false'), false),
        }),
      ],
      'has to be take, alive, ask, done, decline, answer, give back or join',
    ),
    () => true,
  ),

  /** Does it in the ledger of its project, or says why not. */
  carryOut: (
    kept: Pick<Kept, 'act' | 'actOnWhy' | 'reports'>,
    about: AboutTask,
    { picture: shown, ...act }: AgentSays,
    now: number,
  ): Acted | ReportActed | Refused => {
    if (typeof about === 'object' && 'report' in about) {
      return kept.reports.act(about.report, { act, picture: shown ?? null }, now)
    }
    if (shown !== undefined) return NO_REPORTER
    return typeof about === 'number' ? kept.act(about, act, now) : kept.actOnWhy(about, act, now)
  },
} as const
