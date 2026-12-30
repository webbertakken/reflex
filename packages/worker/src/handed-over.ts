import type { Refused } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'
import { reachedBy, type Asked, type SentBy } from './asked.ts'
import { namesTaken } from './names-taken.ts'
import type { ProjectInside } from './project-inside.ts'
import { noProject, say, tooLong } from './say.ts'

const KILOBYTE = 1024

/** What some thousands of events are called, each with its sentence. */
const MOST_OF_NAMES = 1024 * KILOBYTE
/** A picture of 8 KB in base64, with a name. */
const MOST_OF_A_FACE = 12 * KILOBYTE

type Behind = {
  readonly project: (object: string) => ProjectInside
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly note: (noted: Noted) => void
}

type HandedOver<Taken> = {
  /** Whoever comes by another way hears what this takes. */
  readonly takes: string
  /** In bytes. */
  readonly most: number
  readonly take: (inside: ProjectInside, words: string) => Promise<Taken | Refused | null>
  /** What the log says of it once it is there, and when it is refused. */
  readonly taken: string
  readonly refused: string
  readonly says: (taken: Taken) => string
}

/** Takes what the makers say of a project besides its vocabulary, in the place of what they said before. */
const taking =
  <Taken extends object>(
    { takes, most, take, taken, refused, says }: HandedOver<Taken>,
    { project, keyless, sentBy, note }: Behind,
  ) =>
  async (name: string, asked: Asked): Promise<Response> => {
    if (asked.request.method !== 'PUT') return say(405, takes, { allow: 'PUT' })
    if (asked.maker === null) return keyless(asked)

    const sent = await sentBy(asked, most)
    if (sent.words === null) return tooLong(most, note)

    const reached = reachedBy(sent).find((one) => one.name === name)
    const outcome = reached && (await take(project(reached.object), sent.words))
    if (!outcome) return noProject()
    if ('refused' in outcome) {
      note({ level: 'warn', what: refused, project: name })
      return say(400, outcome.refused)
    }

    note({ level: 'info', what: taken, project: name })
    return say(200, says(outcome))
  }

/** What the makers hand over at each of these words within a project. */
export const handedOver = (behind: Behind) =>
  [
    [
      'names',
      taking(
        {
          takes: 'This takes what the events are called.',
          most: MOST_OF_NAMES,
          take: (inside, words) => inside.takeNames(words),
          taken: 'the events of a project were named',
          refused: 'names of events were refused',
          says: namesTaken,
        },
        behind,
      ),
    ],
    [
      'face',
      taking(
        {
          takes: 'This takes what a project is called, and its picture.',
          most: MOST_OF_A_FACE,
          take: (inside, words) => inside.takeFace(words),
          taken: 'a project got a face',
          refused: 'the face of a project was refused',
          says: () => 'It is known by that from now on.',
        },
        behind,
      ),
    ],
  ] as const
