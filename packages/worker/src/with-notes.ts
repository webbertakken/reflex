import { NoteTold, type Clock } from '@reflex/handover'
import type { Signal } from '@reflex/notes'
import type { Asked, reaching } from './asked.ts'
import type { Written } from './pages.ts'

/** Sets what was written about something below what its page counts: docs/specs/017-daybook/daybook.md, "Beside a signal". */
export const withNotes =
  (reach: ReturnType<typeof reaching>) =>
  async (
    { name, asked, clock }: { readonly name: string; readonly asked: Asked; readonly clock: Clock },
    about: Signal,
    writing: Promise<Written | null> | Written | null,
  ): Promise<Written | null> => {
    const [written, notes] = await Promise.all([writing, reach(name, asked)?.notesAbout(about)])
    if (written === null || !notes?.length) return written

    const told = notes.map((note) => NoteTold.of(name, note, clock))
    return {
      text: (faces) => [written.text(faces), ...NoteTold.beside(told)].join('\n'),
      html: (setting) => written.html({ ...setting, notes: told }),
    }
  }

export type WithNotes = ReturnType<typeof withNotes>
