import { Wording, type DaybookPage, type NotesOfKindPage } from '@reflex/handover'
import { daybookOf, notesOf } from './daybook.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'
import { shell, type Setting } from './shell.ts'

type Around = {
  readonly project: string | null
  readonly says: Wording
  /** Its own address, where that is not the book itself. */
  readonly at: string
  readonly main: Html
}

const aroundNotes = ({ project, says, at, main }: Around, setting: Setting): string => {
  const book = project === null ? '/_/days' : `/${project}/days`
  return shell(
    {
      title: `${Wording.text(says)} ${project ?? 'Every project'}. Reflex`,
      asText: `${at}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
      look: 'daybook',
      whose: html`${
          project === null
            ? html`<a class="wide" href="/">Every project</a>`
            : html`<a href="/${project}">${Sentence.name(project)}</a>`
        }<span class="${project === null && 'wide'}" aria-hidden="true">/</span
        ><a href="${book}">Daybook</a>`,
      main,
    },
    setting,
  )
}

/** The pages of what was written, whole: docs/specs/017-daybook/daybook.md. */
export const DaybookHtml = {
  of: (page: DaybookPage, setting: Setting): string =>
    aroundNotes({ ...page, at: page.views.read, main: daybookOf(page) }, setting),

  ofKind: (page: NotesOfKindPage, setting: Setting): string =>
    aroundNotes({ ...page, at: page.list, main: notesOf(page) }, setting),
} as const
