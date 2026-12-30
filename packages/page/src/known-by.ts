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

/** In units of its own, for the page gives it its size. */
const SIDE = 96

const pictureOf = (picture: string): Html =>
  html`<image href="${picture}" width="${SIDE}" height="${SIDE}" />`

const faceOf = (project: string, face: Face | undefined, size: '' | ' small'): Html =>
  face?.picture
    ? html`<svg class="face${size}" viewBox="0 0 ${SIDE} ${SIDE}" aria-hidden="true">
        ${pictureOf(face.picture)}
      </svg>`
    : html`<span class="face${size}" aria-hidden="true"
        >${lettersOf(face?.name ?? ofItself(project))}</span
      >`

/** A picture is most of what a page weighs, so it is in there once, and shown again wherever it belongs. */
const once = (page: string, [project, { picture }]: readonly [string, Face]): string => {
  const drawn = picture === null ? '' : pictureOf(picture).html
  const [before = '', first, ...again] = drawn === '' ? [page] : page.split(drawn)
  if (first === undefined) return before

  const id = `face-${project.replaceAll(/[^\da-z]+/gi, '-')}`
  return [`${before}<g id="${id}">${drawn}</g>${first}`, ...again].join(`<use href="#${id}" />`)
}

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

  fillIn: (page: string, faces: KnownFaces): string => {
    const filled = Object.entries(FILLED).reduce(
      (all, [kind, draw]) =>
        all.replaceAll(
          new RegExp(`<x-${kind} of="([^"]*)" />`, 'g'),
          (_, project: string) => draw(project, faces.get(project)).html,
        ),
      page,
    )
    return [...faces].reduce(once, filled)
  },
} as const
