import type { NoteKept } from '@reflex/ledger'
import type { NoteKind } from '@reflex/notes'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { NoteTold } from './note-told.ts'
import { say, Wording } from './wording.ts'

/** So many stand on one page (default). */
const MOST = 50

/** What the list of each kind is called in an address, and in its first sentence. */
const LISTS = [
  ['lessons', 'lesson', 'lesson', 'What was learned'],
  ['ideas', 'idea', 'idea', 'Ideas'],
  ['left', 'left', 'thing left undone', 'What was left undone'],
  ['said', 'said', 'thing that somebody said', 'What people said'],
] as const satisfies readonly (readonly [string, NoteKind, string, string])[]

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
}

const addressOf = (project: string | null, list: string): string =>
  `${project === null ? '/_' : `/${project}`}/days/${list}`

const COUNTED: Readonly<Record<string, string>> = {
  left: 'Nothing was left undone.',
  said: 'Nothing that somebody said was written down.',
}

const saysOf = (list: string, one: string, many: number, hasMore: boolean): Wording => {
  if (many === 0) return say`${COUNTED[list] ?? `No ${one} was written yet.`}`
  const things = many === 1 ? `1 ${one}` : `${Count.inDigits(many)} ${one.replace(/^(\w+)/, '$1s')}`
  return hasMore ? say`The last ${things}.` : say`${things}.`
}

export const NotesOfKindPage = {
  /** One more than there is room for, so that it is known whether there are more. */
  asks: MOST + 1,

  kindOf: (list: string): NoteKind | null => LISTS.find(([name]) => name === list)?.[1] ?? null,

  of: (
    { project, list }: { readonly project: string | null; readonly list: string },
    answers: readonly { readonly project: string; readonly notes: readonly NoteKept[] }[],
    clock: Clock,
  ): NotesOfKindPage => {
    const [, , one, name] = LISTS.find(([its]) => its === list) ?? LISTS[0]
    const all = answers
      .flatMap(({ project: its, notes }) => notes.map((note) => ({ project: its, note })))
      .toSorted((a, b) => b.note.at - a.note.at)
    const shown = all.slice(0, MOST)
    const last = shown.at(-1)
    const hasMore = all.length > MOST
    return {
      project,
      list: addressOf(project, list),
      name,
      says: saysOf(list, one, shown.length, hasMore),
      notes: shown.map(({ project: its, note }) =>
        NoteTold.of(its, note, clock, addressOf(project, '').slice(0, -1)),
      ),
      older: hasMore && last ? `${addressOf(project, list)}?before=${last.note.at}` : null,
      others: LISTS.map(([to, , , its]) => ({
        name: its,
        to: addressOf(project, to),
        isIt: to === list,
      })),
    }
  },

  text: ({ says, notes, older }: NotesOfKindPage): string =>
    [
      `# ${Wording.text(says)}`,
      '',
      ...(notes.length === 0 ? [] : [NoteTold.warning, '']),
      ...notes.flatMap(NoteTold.text),
      ...(older === null ? [] : [`- more: ${older}&as=text`, '']),
    ].join('\n'),
} as const
