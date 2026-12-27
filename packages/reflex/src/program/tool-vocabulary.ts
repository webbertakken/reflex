import type { EventList } from '@reflex/counting'
import type { KnownSentence } from '@reflex/problems'
import { programSentences } from './program-sentences.ts'
import { PLATFORMS } from './runs-on.ts'

/** The step of a run whose command is not listed. */
export const RUN = 'run'

/** The vocabulary of a tool, as its makers hand it to Reflex. */
export type ToolVocabulary<
  Own extends EventList = EventList,
  Step extends string = string,
  Way extends string = string,
> = {
  readonly users: 'repositories'
  /** The events that the tool tells, beside those of a run, which it tells by itself. */
  readonly events: Own
  readonly steps: readonly Step[]
  readonly platforms: readonly string[]
  /** Its ways in, each with how many repositories are expected there. */
  readonly ways: { readonly [Name in Way]: number }
  readonly sentences: readonly KnownSentence[]
}

/** What the makers of a tool say of it. All that they leave out has an answer of its own. */
export type SaidOfTool<Own extends EventList, Step extends string, Way extends string> = {
  /** Its commands, such as `build` and `remote add`. */
  readonly commands?: readonly string[]
  readonly events?: Own
  /** What a run does within a command, such as `load`. */
  readonly steps?: readonly Step[]
  readonly platforms?: readonly string[]
  readonly ways?: { readonly [Name in Way]: number }
  readonly sentences?: readonly KnownSentence[]
}

const NO_EVENTS = {} as const satisfies EventList

const WAYS = { terminal: 100, pipeline: 100 }

function of<
  const Own extends EventList = typeof NO_EVENTS,
  const Step extends string = never,
  const Way extends string = keyof typeof WAYS,
>(said: SaidOfTool<Own, Step, Way>): ToolVocabulary<Own, Step, Way>
function of({
  commands = [],
  events = NO_EVENTS,
  steps = [],
  platforms = PLATFORMS,
  ways = WAYS,
  sentences = [],
}: SaidOfTool<EventList, string, string>): ToolVocabulary {
  const run = { end: ['well', 'badly'], ...(commands.length > 0 && { command: commands }) }
  return {
    users: 'repositories',
    events: { [RUN]: run, ...events },
    steps: [...new Set([RUN, ...commands, ...steps])],
    platforms,
    ways,
    sentences: [...sentences, ...programSentences('user')],
  }
}

/**
 * What a tool tells by itself, and what its makers add: docs/specs/009-sending/tool.md. The type has
 * their own words alone, so that nobody tells a second time what a run tells by itself.
 */
export const ToolVocabulary = { of } as const
