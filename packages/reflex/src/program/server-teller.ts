import type { EventOf } from '@reflex/counting'
import { Answers, type AroundServer } from './answers.ts'
import type { ServerVocabulary } from './server-vocabulary.ts'

/** Whose error it is, for a server that tells for others. Without a version nothing is told of it. */
export type Of = { readonly version: string | null }

/** What a server tells, of each version apart, and its switch: docs/specs/009-sending/server.md. */
export const ServerTeller = {
  of: <const Words extends ServerVocabulary>(vocabulary: Words, around: AroundServer) => {
    const { version: own, send } = around
    let isOn = true
    /** A message has one version, so what waits is gathered by it. */
    let waiting = new Map<string, Answers<Words>>()

    const of = (version: string): Answers<Words> => {
      const known = waiting.get(version)
      if (known !== undefined) return known

      const its: Answers<Words> = Answers.of(vocabulary, {
        ...around,
        version,
        // Its timers go on when the switch is turned, and what they would tell is forgotten.
        send: (message) => {
          if (waiting.get(version) === its) send(message)
        },
      })
      waiting.set(version, its)
      return its
    }

    return {
      event: (...event: EventOf<Words['events']>): void => {
        if (isOn) of(own).event(...event)
      },

      error: (thrown: unknown, path?: string, { version }: Of = { version: own }): void => {
        if (isOn && version !== null) of(version).error(thrown, path)
      },

      answered: (path: string, status: number, isTold?: boolean): void => {
        if (isOn) of(own).answered(path, status, isTold)
      },

      /** What still waits at the end, as one message for each version. */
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
