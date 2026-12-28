import type { EventOf, ProjectEvent, SharedNumber } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { RecognisedSentence } from '@reflex/problems'
import { wordsOf } from './thrown.ts'
import { RUN, type ToolVocabulary } from './tool-vocabulary.ts'

/** As many events, errors and folders as go into one message: docs/specs/009-sending/messages.md. */
const MOST = 100

/** The two that a run tells by itself: its command, and how it ended. */
const OF_ITSELF = 2

/** All that is known of a run when it starts. */
export type Begun = {
  readonly version: string
  readonly by: Cause
  /** What stands behind the name of the tool. */
  readonly args: readonly string[]
  readonly on: { readonly [platform: string]: string | null }
  readonly repository: { readonly number: SharedNumber; readonly way: string } | null
}

type Told = { readonly step: string; readonly words: string | undefined }

/** The longest command with which the arguments begin, options left out. */
const commandIn = (args: readonly string[], commands: readonly string[]): string | null => {
  const words = args.filter((arg) => !arg.startsWith('-'))
  const [longest = null] = commands
    .filter((command) => command.split(' ').every((word, nth) => word === words[nth]))
    .toSorted((one, other) => other.length - one.length)
  return longest
}

/** What a tool tells of one run: docs/specs/009-sending/tool.md. */
export const ToolRun = {
  of: <Vocabulary extends ToolVocabulary>(
    { events: list, sentences }: Vocabulary,
    { version, by, args, on, repository }: Begun,
  ) => {
    const command = commandIn(args, list[RUN]?.['command'] ?? [])
    const events: ProjectEvent[] = []
    const errors = new Map<string, Told>()
    const folders = new Set<SharedNumber>()
    let step = command ?? RUN

    return {
      event: (...event: EventOf<Vocabulary['events']>): void => {
        if (events.length < MOST - OF_ITSELF) events.push(event)
      },

      /** What the run does from now on. */
      step: (next: Vocabulary['steps'][number]): void => {
        step = next
      },

      /** The same error in one step is told once. */
      error: (thrown: unknown): void => {
        const words = RecognisedSentence.in(wordsOf(thrown), sentences)?.words
        if (errors.size < MOST) errors.set(JSON.stringify([step, words]), { step, words })
      },

      folder: (number: SharedNumber): void => {
        if (folders.size < MOST) folders.add(number)
      },

      /** All of it as one message, once the run ended. */
      ended: (how: 'well' | 'badly'): string => {
        const ofItself: ProjectEvent[] = [[RUN, 'end', how]]
        if (command !== null) ofItself.unshift([RUN, 'command', command])
        return JSON.stringify({
          place: 'machine',
          version,
          by,
          runs: 1,
          events: [...ofItself, ...events],
          errors: Array.from(errors.values(), (error) => ({ ...error, on })),
          ...(repository && { repository: { ...repository, folders: [...folders] } }),
        })
      },
    }
  },
} as const
