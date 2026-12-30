import type { Face } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** What people know each project by, by its address. Whoever has no face is not in it. */
export type KnownFaces = ReadonlyMap<string, Face>

const ofItself = (project: string): string => project.slice(project.indexOf('/') + 1)

/** Two letters at most, by which a name is known before it is read. */
const lettersOf = (name: string): string => {
  const [first = '', second = ''] = name.split(/[^\p{L}\d]+/u).map((word) => word.slice(0, 1))
  return `${first.toUpperCase()}${second}`
}

/** Its account is hidden from whoever is in one alone, by `data-one`. */
const nameOf = (project: string, face: Face | undefined): Html => {
  const [its, account] = [ofItself(project), project.slice(0, project.indexOf('/') + 1)]
  return html`${account !== '' && html`<span class="its">${account}</span>`}${face?.name ?? its}`
}

const faceOf = (project: string, face: Face | undefined, size: '' | ' small'): Html =>
  face?.picture
    ? html`<img class="face${size}" src="${face.picture}" alt="" />`
    : html`<span class="face${size}" aria-hidden="true"
        >${lettersOf(face?.name ?? ofItself(project))}</span
      >`

/** Where nothing but words can stand, such as in the title of a page. */
const wordsOf = (project: string, face: Face | undefined): Html => html`${face?.name ?? project}`

/** What stands in each kind of blank. */
const FILLED = {
  name: nameOf,
  words: wordsOf,
  face: (project, face) => faceOf(project, face, ''),
  small: (project, face) => faceOf(project, face, ' small'),
} as const satisfies Record<string, (project: string, face: Face | undefined) => Html>
const blank = (kind: keyof typeof FILLED, project: string): Html =>
  html`<x-${kind} of="${project}" />`

/**
 * What a project is called and what it looks like is kept with that project, and is the same on every
 * part of every page. So a part leaves a blank for it, and the shell around the page fills all of them
 * in. No words of anybody else can be a blank, for in those `<` is no tag.
 */
export const KnownBy = {
  name: (project: string): Html => blank('name', project),
  words: (project: string): Html => blank('words', project),
  face: (project: string): Html => blank('face', project),
  /** As large as a line of text, for where the name stands beside it. */
  smallFace: (project: string): Html => blank('small', project),

  fillIn: (page: string, faces: KnownFaces): string =>
    Object.entries(FILLED).reduce(
      (filled, [kind, draw]) =>
        filled.replaceAll(
          new RegExp(`<x-${kind} of="([^"]*)" />`, 'g'),
          (_, project: string) => draw(project, faces.get(project)).html,
        ),
      page,
    ),
} as const
