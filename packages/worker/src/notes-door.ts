import { Key } from '@reflex/accounts'
import { Clock, ProblemName, Wording } from '@reflex/handover'
import type { NoteAnswered, TooMany } from '@reflex/ledger'
import type { Noted } from '@reflex/strangers'
import { reachedBy, type Asked, type SentBy } from './asked.ts'
import type { ProjectInside } from './project-inside.ts'
import { ReaderZone } from './reader-zone.ts'
import { noProject, nothingChanged, say, tooLong } from './say.ts'

const KILOBYTE = 1024

/** 4,000 letters of any script, as a form writes them down. */
const MOST_OF_A_NOTE = 64 * KILOBYTE

/** What lies within a project under `notes`. */
const WITHIN = /^notes(?:\/(?<number>[1-9]\d{0,14}))?$/

type Behind = {
  readonly project: (object: string) => ProjectInside
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly tooMany: (outcome: TooMany, name: string) => Response
  /** One note, for whoever reads it. */
  readonly one: (name: string, number: number, asked: Asked) => Promise<Response>
  readonly now: () => number
  /** The time zone of whoever reads, when they name none. */
  readonly zone: string
  readonly note: (noted: Noted) => void
}

/** Whether a person wrote it, on the page of a day. */
const isForm = ({ headers }: Request): boolean =>
  headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') === true

/** What stands in a form as a note. The same words on one day are one note, for a form can be sent twice. */
const noteIn = async (words: string, name: string, day: string): Promise<string> => {
  const form = new URLSearchParams(words)
  const [says, kind] = [form.get('says') ?? '', form.get('kind') ?? '']
  const id = await Key.digestOf([name, day, kind, says].join('\n'))
  return JSON.stringify({ id, says, ...(kind !== '' && { kind }) })
}

const answerOf = (name: string, { number, offers }: NoteAnswered): string => {
  const at = `${name}/notes/${number}`
  if (offers.length === 0) return `Kept as ${at}.`
  return [
    `Kept as ${at}. When it is about one of these, say so: reflex note ${at} --about ${offers[0]?.number}`,
    ...offers.map((one) => `- ${one.number}: ${Wording.text(ProblemName.of(one))}`),
  ].join('\n')
}

/** What agents and people write about their work comes in here: docs/specs/017-daybook/daybook.md, "How it comes in". */
export const NotesDoor = {
  of: ({ project, keyless, sentBy, tooMany, one, now, zone, note }: Behind) => {
    const dayOf = ({ request }: Asked): string => {
      const at = now()
      return Clock.at(at, ReaderZone.of(request.headers.get('cookie')) ?? zone).date(at)
    }

    const toDay = (name: string, asked: Asked, query = ''): Response =>
      say(303, 'It is in the daybook.', { location: `/${name}/days/${dayOf(asked)}${query}` })

    const write = async (name: string, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_A_NOTE)
      if (sent.words === null) return tooLong(MOST_OF_A_NOTE, note)

      const isOfPerson = isForm(asked.request)
      const told = isOfPerson ? await noteIn(sent.words, name, dayOf(asked)) : sent.words
      const its = reachedBy(sent).find((reached) => reached.name === name)
      const outcome = its && (await project(its.object).takeNote(told, its.most))
      if (!outcome) return noProject()
      if ('tooMany' in outcome) return tooMany(outcome, name)
      if ('refused' in outcome) {
        note({ level: 'warn', what: 'a note was refused', project: name, why: outcome.refused })
        return say(400, outcome.refused)
      }
      if (outcome.isNew) note({ level: 'info', what: 'a note came', project: name })
      const query = new URLSearchParams({ note: `${name}/${outcome.number}` })
      return isOfPerson
        ? toDay(name, asked, `?${query}`)
        : say(outcome.isNew ? 201 : 200, answerOf(name, outcome))
    }

    /** Names what a note is about, or takes it back. */
    const change = async (name: string, number: number, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_A_NOTE)
      if (sent.words === null) return tooLong(MOST_OF_A_NOTE, note)

      const isTakenBack = asked.request.method === 'DELETE' || sent.words === 'does=undo'
      const its = reachedBy(sent).find((reached) => reached.name === name)
      const inside = its && project(its.object)
      const outcome = await (isTakenBack
        ? inside?.takeBackNote(number)
        : inside?.nameInNote(number, sent.words))
      if (!outcome) return noProject()

      const what = isTakenBack ? 'a note was taken back' : 'somebody said what a note is about'
      if ('refused' in outcome) {
        note({ level: 'warn', what, project: name, why: outcome.refused })
        return nothingChanged(outcome)
      }
      note({ level: 'info', what, project: name })
      if (isForm(asked.request)) return toDay(name, asked)
      return say(200, isTakenBack ? 'It is taken back.' : 'It stands beside that now.')
    }

    /** What is there within a project, or null when it is nothing of this. */
    return (within: string): ((name: string, asked: Asked) => Promise<Response>) | null => {
      const found = WITHIN.exec(within)?.groups
      if (found === undefined) return null
      const number = found['number'] === undefined ? null : Number(found['number'])

      return async (name, asked) => {
        if (asked.maker === null) return keyless(asked)
        const { method } = asked.request
        if (number === null) {
          return method === 'POST'
            ? write(name, asked)
            : say(405, `This takes a note. Read them at /${name}/days.`, { allow: 'POST' })
        }
        if (method === 'GET') return one(name, number, asked)
        return method === 'POST' || method === 'DELETE'
          ? change(name, number, asked)
          : say(405, 'This is a note.', { allow: 'GET, POST, DELETE' })
      }
    }
  },
} as const
