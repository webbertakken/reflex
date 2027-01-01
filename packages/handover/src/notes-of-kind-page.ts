import type { NoteKept } from '@reflex/ledger'
import type { NoteKind } from '@reflex/notes'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { NoteTold } from './note-told.ts'
import { say, Wording } from './wording.ts'

/** So many stand on one page (default). */
const MOST = 50

/** What the list of each kind is called in an address, and in its first sentence. */
const LISTS = {
  lessons: {
    kind: 'lesson',
    one: 'lesson',
    name: 'What was learned',
    none: 'No lesson was written yet.',
  },
  ideas: { kind: 'idea', one: 'idea', name: 'Ideas', none: 'No idea was written yet.' },
  left: {
    kind: 'left',
    one: 'thing left undone',
    name: 'What was left undone',
    none: 'Nothing was left undone.',
  },
  said: {
    kind: 'said',
    one: 'thing that somebody said',
    name: 'What people said',
    none: 'Nothing that somebody said was written down.',
  },
} as const satisfies Record<
  string,
  {
    readonly kind: NoteKind
    readonly one: string
    readonly name: string
    readonly none: string
  }
>

export type NotesList = keyof typeof LISTS

/** Every note of one kind, the last first: docs/specs/017-daybook/daybook.md, "To find something again". */
export type NotesOfKindPage = {
  readonly project: string | null
  readonly list: string
  readonly name: string
  readonly says: Wording
  readonly notes: readonly NoteTold[]
  /** Where those are that came before these, or null when these are the last. */
  readonly older: string | null
  /** The lists of every kind. */
  readonly others: readonly { readonly name: string; readonly to: string; readonly isIt: boolean }[]
  /** One for each project that did not answer. */
  readonly silent: readonly string[]
}

const addressOf = (project: string | null, list: string): string =>
  `${project === null ? '/_' : `/${project}`}/days/${list}`

const saysOf = (one: string, many: number, hasMore: boolean): Wording => {
  const things = many === 1 ? `1 ${one}` : `${Count.inDigits(many)} ${one.replace(/^(\w+)/, '$1s')}`
  return hasMore ? say`The last ${things}.` : say`${things}.`
}

export const NotesOfKindPage = {
  /** One more than there is room for, so that it is known whether there are more. */
  asks: MOST + 1,

  isOne: (list: string): list is NotesList => Object.hasOwn(LISTS, list),

  kindOf: (list: NotesList): NoteKind => LISTS[list].kind,

  of: (
    { project, list }: { readonly project: string | null; readonly list: NotesList },
    answers: readonly { readonly project: string; readonly notes: readonly NoteKept[] | null }[],
    clock: Clock,
  ): NotesOfKindPage => {
    const { name, one, none } = LISTS[list]
    const all = answers
      .flatMap(({ project: its, notes }) => (notes ?? []).map((note) => ({ project: its, note })))
      .toSorted((a, b) => b.note.at - a.note.at)
    const shown = all.slice(0, MOST)
    const last = shown.at(-1)
    const hasMore = all.length > MOST
    return {
      project,
      list: addressOf(project, list),
      name,
      says: shown.length === 0 ? say`${none}` : saysOf(one, shown.length, hasMore),
      notes: shown.map(({ project: its, note }) =>
        NoteTold.of(its, note, clock, addressOf(project, '').slice(0, -1)),
      ),
      older: hasMore && last ? `${addressOf(project, list)}?before=${last.note.at}` : null,
      others: Object.entries(LISTS).map(([to, its]) => ({
        name: its.name,
        to: addressOf(project, to),
        isIt: to === list,
      })),
      silent: answers.filter(({ notes }) => notes === null).map((its) => its.project),
    }
  },

  text: ({ says, notes, older, silent }: NotesOfKindPage): string =>
    [
      `# ${Wording.text(says)}`,
      '',
      ...(notes.length === 0 ? [] : [NoteTold.warning, '']),
      ...notes.flatMap(NoteTold.text),
      ...silent.map((project) => `${project} did not answer.`),
      ...(older === null ? [] : [`- more: ${older}&as=text`, '']),
    ].join('\n'),
} as const
