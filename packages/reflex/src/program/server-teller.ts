import type { EventOf } from '@reflex/counting'
import type { Cause } from '@reflex/messages'
import { Answers, type AroundServer } from './answers.ts'
import type { ServerVocabulary } from './server-vocabulary.ts'
import { wordsOf } from './thrown.ts'

/** Whose error or job it is, for a server that tells for others. Without a version nothing is told of it. */
export type Of = { readonly version: string | null }

/** What a server tells, of each version and each cause apart, and its switch: docs/specs/009-sending/server.md. */
export const ServerTeller = {
  of: <const Words extends ServerVocabulary>(vocabulary: Words, around: AroundServer) => {
    const { version: own, by: usual, send } = around
    let isOn = true
    /** A message has one version and one cause, so what waits is gathered by both. */
    let waiting = new Map<string, Answers<Words>>()

    const of = (version: string, by: Cause): Answers<Words> => {
      const key = `${by} ${version}`
      const known = waiting.get(key)
      if (known !== undefined) return known

      const its: Answers<Words> = Answers.of(vocabulary, {
        ...around,
        version,
        by,
        // Its timers go on when the switch is turned, and what they would tell is forgotten.
        send: (message) => {
          if (waiting.get(key) === its) send(message)
        },
      })
      waiting.set(key, its)
      return its
    }

    const toldBy = (cause: Cause) => {
      // Whatever a test starts is a test, whoever it says that it stands for.
      const by = usual === 'test' ? usual : cause
      return {
        event: (...event: EventOf<Words['events']>): void => {
          if (isOn) of(own, by).event(...event)
        },

        error: (thrown: unknown, path?: string, its?: Of): void => {
          const { version } = its ?? { version: own }
          if (!isOn || version === null) return
          // Of an error of another process only its words are told, for its stack is that of whoever read it.
          of(version, by).error(its === undefined ? thrown : wordsOf(thrown), path)
        },

        answered: (path: string, status: number, isTold?: boolean): void => {
          if (isOn) of(own, by).answered(path, status, isTold)
        },

        ran: ({ version }: Of = { version: own }): void => {
          if (isOn && version !== null) of(version, by).ran()
        },
      }
    }

    return {
      ...toldBy(usual),
      by: toldBy,

      /** What still waits at the end, as one message for each version and each cause. */
      rest: (): readonly string[] =>
        [...waiting.values()].map((its) => its.rest()).filter((message) => message !== null),

      isOn: (): boolean => isOn,

      turn: (to: 'on' | 'off'): void => {
        isOn = to === 'on'
        waiting = new Map()
      },
    }
  },
} as const
