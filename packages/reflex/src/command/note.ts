import type { Around, End } from './run.ts'

/** What `note` takes besides its words. */
export const NOTE_OPTIONS = {
  title: { type: 'string' },
  kind: { type: 'string' },
  about: { type: 'string', multiple: true },
  undo: { type: 'boolean' },
} as const

export type NoteOptions = {
  readonly title?: string
  readonly kind?: string
  readonly about?: string[]
  readonly undo?: boolean
}

/** A new one, what one is about, or that one is taken back. */
export type NoteCommand =
  | { readonly notes: string; readonly told: Readonly<Record<string, string | readonly string[]>> }
  | { readonly note: string; readonly about: readonly string[] }
  | { readonly note: string; readonly isUndone: true }

/** Notes that nobody took yet, on the machine on which they were written. */
export type Waiting = {
  readonly keep: (text: string) => Promise<void>
  readonly all: () => Promise<readonly { readonly file: string; readonly text: string }[]>
  readonly drop: (file: string) => Promise<void>
}

type Answer = { readonly status: number; readonly words: string }

type Asking = Pick<Around, 'waiting' | 'say' | 'complain' | 'now'> & {
  readonly origin: string
  readonly ask: (path: string, init: RequestInit) => Promise<Answer | null>
  readonly endWith: (answer: Answer | null) => End
}

const ONE = /^(?<project>\/.+)\/notes\/\d+$/

/** What it is about, as it goes by within its project. */
const within =
  (project: string) =>
  (about: string): string => {
    const [its, own] = [about.replace(/^\/*/, ''), `${project.slice(1)}/`]
    return its.startsWith(own) ? its.slice(own.length) : its
  }

/** Whether it may be taken later: nobody is there, something broke there, or it was too much. */
const isForLater = (answer: Answer | null): boolean =>
  answer === null || answer.status >= 500 || answer.status === 429 || answer.status === 401

const isWritten = (
  value: unknown,
): value is { readonly origin: string; readonly path: string; readonly body: string } =>
  typeof value === 'object' &&
  value !== null &&
  ['origin', 'path', 'body'].every((field) => typeof Reflect.get(value, field) === 'string')

/** What agents write into the daybook: docs/specs/017-daybook/daybook.md, "How it comes in". */
export const Note = {
  /** Why these options go with no such command, or null when all is well. */
  misused: (name: string, { title, kind, about, undo }: NoteOptions): string | null =>
    name !== 'note' && (title ?? kind ?? about ?? undo) !== undefined
      ? 'Only note has --title, --kind, --about and --undo.'
      : null,

  of: (
    path: string,
    said: string,
    { title, kind, about = [], undo }: NoteOptions,
    agent: string,
  ): NoteCommand | { readonly wrong: string } => {
    const project = ONE.exec(path)?.groups?.['project']
    if (project !== undefined) {
      if (said !== '' || (title ?? kind) !== undefined)
        return { wrong: 'A note stays as it was written. Write another one.' }
      if (undo) return { note: path, isUndone: true }
      return about.length === 0
        ? { wrong: 'Say what it is about, as in --about 51, or take it back with --undo.' }
        : { note: path, about: about.map(within(project)) }
    }
    if (path === '/' || undo || said === '')
      return { wrong: 'Say of what, and what: reflex note harbour "The tram kept the day."' }
    return {
      notes: `${path}/notes`,
      told: {
        says: said,
        ...(title !== undefined && { title }),
        ...(kind !== undefined && { kind }),
        ...(about.length > 0 && { about: about.map(within(path)) }),
        ...(agent !== '' && { agent }),
      },
    }
  },

  run: async (command: NoteCommand, around: Asking): Promise<End> => {
    const { waiting, say, complain, now, origin, ask, endWith } = around
    const post = (path: string, body: string) => ask(path, { method: 'POST', body })
    if ('note' in command) {
      return endWith(
        'about' in command
          ? await post(command.note, JSON.stringify({ about: command.about }))
          : await ask(command.note, { method: 'DELETE' }),
      )
    }

    /** Sends what waited for this Reflex, the first one first, until nobody takes any more. */
    const sendWaiting = async (): Promise<void> => {
      for (const { file, text } of await waiting.all()) {
        const kept: unknown = JSON.parse(text)
        if (!isWritten(kept) || kept.origin !== origin) continue
        const answer = await post(kept.path, kept.body)
        if (answer === null || isForLater(answer)) return
        await waiting.drop(file)
        if (answer.status < 300) say(`A note that waited went along. ${answer.words}`)
        else complain(`A note that waited was refused: ${answer.words} It was: ${kept.body}`)
      }
    }

    const body = JSON.stringify({
      id: crypto.randomUUID(),
      at: new Date(now()).toISOString(),
      ...command.told,
    })
    const answer = await post(command.notes, body)
    if (!isForLater(answer)) {
      const end = endWith(answer)
      await sendWaiting()
      return end
    }
    try {
      await waiting.keep(JSON.stringify({ origin, path: command.notes, body }))
    } catch (error) {
      complain(`The note could not be kept on this machine either: ${String(error)}`)
      return endWith(answer)
    }
    const why = answer === null ? `No Reflex answers at ${origin}.` : answer.words
    say(`${why} The note waits on this machine, and goes along with the next one.`)
    return 0
  },
} as const
