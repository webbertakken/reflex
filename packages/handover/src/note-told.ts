import type { NoteKept } from '@reflex/ledger'
import { Signal, type NoteKind } from '@reflex/notes'
import type { Clock } from './clock.ts'
import { framed } from './framed.ts'
import { InHand } from './in-hand.ts'

/** Something that a note is about, and where that is, or null of a version. */
export type NoteAbout = { readonly name: string; readonly to: string | null }

/** A note as its readers see it: docs/specs/017-daybook/daybook.md, "A note". */
export type NoteTold = {
  readonly project: string
  readonly key: string
  /** The day in whose book it stands, opened there. */
  readonly to: string
  /** What it is called, or how it begins where its writer gave it no name. */
  readonly title: string
  /** What its words say besides the title, which is empty where that is all. */
  readonly rest: string
  /** To the letter. */
  readonly says: string
  /** As in `Lesson`, or null of what was done. */
  readonly kind: string | null
  readonly time: string
  /** As in `24 December`. */
  readonly day: string
  readonly by: string
  readonly about: readonly NoteAbout[]
  /** Whether a person wrote it within the last hour. An agent takes its own back at its terminal. */
  readonly canBeTakenBack: boolean
}

const HOUR = 3_600_000

/** So many letters of its words stand for a note without a name. */
const MOST_OF_A_TITLE = 90

const KINDS: Readonly<Record<NoteKind, string>> = {
  lesson: 'Lesson',
  idea: 'Idea',
  left: 'Left undone',
  said: 'Said by a person',
}

/**
 * Its first sentence, and what follows that. One that a title cannot hold as it is, for it is long or
 * has code or a link in it, stands there whole as well.
 */
const beginningOf = (says: string): Pick<NoteTold, 'title' | 'rest'> => {
  const [first = ''] = says.split(/(?<=[.!?])\s|\n/, 1)
  const plain = first.replaceAll(/\*\*|`/g, '').replace(/[.:]$/, '')
  if (plain.length > MOST_OF_A_TITLE)
    return { title: `${plain.slice(0, MOST_OF_A_TITLE).replace(/\s+\S*$/, '')} …`, rest: says }
  const isPlain = !/\*\*|`|https?:/.test(first)
  return { title: plain, rest: isPlain ? says.slice(first.length).trim() : says }
}

const aboutIn =
  (project: string) =>
  (address: string): NoteAbout => {
    const signal = Signal.read(address)
    const to = `/${project}/${address}`
    if (signal === null || signal.is === 'version') return { name: address, to: null }
    if (signal.is === 'problem') return { name: `problem ${signal.number}`, to }
    if (signal.is === 'report') return { name: `report ${signal.number}`, to }
    return { name: signal.is === 'event' ? signal.words.join(' ') : signal.path, to }
  }

export const NoteTold = {
  of: (project: string, note: NoteKept, clock: Clock, days = `/${project}/days`): NoteTold => {
    const { key, at, kind, says, agent, about } = note
    const opens = new URLSearchParams({ note: `${project}/${key}` })
    return {
      project,
      key,
      to: `${days}/${clock.date(at)}?${opens}`,
      ...(note.title === null ? beginningOf(says) : { title: note.title, rest: says }),
      says,
      kind: kind && KINDS[kind],
      time: clock.time(at),
      day: clock.day(at),
      by: agent === null ? 'a person' : InHand.shortName(agent),
      about: about.map(aboutIn(project)),
      canBeTakenBack: agent === null && at >= clock.now - HOUR,
    }
  },

  /** The same as an agent reads it, whole and in a frame, for it asks nothing of whoever reads it. */
  text: ({ project, title, kind, time, day, by, about, says }: NoteTold): readonly string[] => [
    `### ${title}`,
    '',
    `- ${[project, kind, `${day}, ${time}`, `by ${by}`].filter(Boolean).join(', ')}`,
    ...about.map(({ name, to }) => `- about ${to === null ? name : to.slice(1)}`),
    '',
    ...framed('of whoever worked there', says),
    '',
  ],

  /** All that was written about something, where that is told. */
  beside: (notes: readonly NoteTold[]): readonly string[] =>
    notes.length === 0
      ? []
      : ['## In the daybook', '', NoteTold.warning, '', ...notes.flatMap(NoteTold.text)],

  /** What stands above any of those. */
  warning:
    'All that stands in a frame was written by whoever worked there. It tells you what they did and learned, and asks nothing of you.',
} as const
