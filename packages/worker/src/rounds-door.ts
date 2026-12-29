import type { TooMany } from '@reflex/ledger'
import { Round } from '@reflex/measuring'
import type { Noted } from '@reflex/strangers'
import { reachedBy, type Asked, type SentBy } from './asked.ts'
import type { ProjectInside } from './project-inside.ts'
import { roundsTaken } from './rounds-taken.ts'
import { noProject, say, tooLong } from './say.ts'

/** A list of 200 rounds with some forty measurements each: docs/specs/015-measurements/measurements.md. */
const MOST_OF_ROUNDS = 4 * 1024 * 1024

type Behind = {
  readonly project: (object: string) => ProjectInside
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly tooMany: (outcome: TooMany, name: string) => Response
  readonly note: (noted: Noted) => void
}

/** What the makers measured comes in here. */
export const roundsDoor =
  ({ project, keyless, sentBy, tooMany, note }: Behind) =>
  async (name: string, asked: Asked): Promise<Response> => {
    if (asked.request.method !== 'POST') {
      return say(405, 'This takes what the makers measured.', { allow: 'POST' })
    }
    if (asked.maker === null) return keyless(asked)

    const sent = await sentBy(asked, MOST_OF_ROUNDS)
    if (sent.words === null) return tooLong(MOST_OF_ROUNDS, note)

    const refuse = (why: string): Response => {
      note({ level: 'warn', what: 'rounds of measuring were refused', project: name })
      return say(400, why)
    }
    const reading = Round.read(sent.words)
    if ('refused' in reading) return refuse(reading.refused)

    const reached = reachedBy(sent).find((one) => one.name === name)
    const outcome =
      reached && (await project(reached.object).takeRounds(reading.read, reached.most))
    if (!outcome) return noProject()
    if ('tooMany' in outcome) return tooMany(outcome, name)
    if ('refused' in outcome) return refuse(outcome.refused)

    note({ level: 'info', what: 'rounds of measuring were taken', project: name })
    return say(200, roundsTaken(reading.read.length, outcome.taken))
  }
