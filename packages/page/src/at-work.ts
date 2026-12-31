import type { Progress } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { numbered } from './numbered.ts'
import { proofBar } from './proof-bar.ts'

/** What agents do with a problem, in the order in which somebody asks for it. */
const COLUMNS = [
  { name: 'Working now', holds: ['working', 'silent', 'waiting'] },
  { name: 'Being watched', holds: ['watched'] },
  { name: 'Held', holds: ['held'] },
  { name: 'Over by itself', holds: ['closed'] },
] as const satisfies readonly { name: string; holds: readonly Progress['is'][] }[]

const RING = html`<svg class="turning" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M8 2a6 6 0 1 1-6 6" />
</svg>`

const TICK = html`<svg class="tick" viewBox="0 0 16 16" aria-hidden="true">
  <circle cx="8" cy="8" r="7.5" />
  <path d="M4.8 8.3l2.3 2.3 4.2-4.8" />
</svg>`

/** How far it is, by a sign that nobody has to read, and in words. */
const farOf = (progress: Progress, stands: Html | false): Html => {
  if (progress.is === 'watched')
    return html`<div class="far">
      ${progress.share !== null && proofBar(progress.share)} ${stands && html`<p>${stands}</p>`}
    </div>`
  const sign = { working: RING, held: TICK, closed: TICK, silent: '', waiting: '' }[progress.is]
  return html`<p class="far is-${progress.is}-now">${sign}${stands}</p>`
}

type Row = {
  readonly progress: Progress
  /** How it stands, as it reads. */
  readonly reads: string
  readonly stands: Html
  /** The row, with how it stands unless its column says that of all. */
  readonly draw: (stands: Html | false) => Html
}

/** The row of a problem in its column: what broke, whose it is, and how far it is. */
export const workOf = (
  {
    says,
    stands,
    id,
    to,
    project,
    number,
    from,
    on,
    isKnown,
  }: {
    readonly says: Html
    readonly stands: Html | false
    readonly id: string
    readonly to: string
    readonly project: string
    readonly number: number | undefined
    /** Who told of it, where a person did. */
    readonly from: string | undefined
    /** On which pages of a site it came, where its project is known already. */
    readonly on?: string | undefined
    /** Whether the page and its sentence say already whose it is and where it came. */
    readonly isKnown: boolean
  },
  progress: Progress,
  more: Html,
): Html =>
  html`<li class="row work" id="${id}" data-state="${progress.is}">
    ${on === undefined && !isKnown && KnownBy.smallFace(project)}
    <div>
      <h4><a href="${to}">${says}</a></h4>
      ${
        !isKnown &&
        html`<p class="quiet">
          ${on === undefined ? KnownBy.name(project) : `On ${on}`}
          ${numbered(number)}${from !== undefined && html`<span class="id">${from}</span>`}
        </p>`
      }
      ${farOf(progress, stands)}${more}
    </div>
  </li>`

/** Each column that has something in it. */
export const columnsOf = (rows: readonly Row[]): Html =>
  html`<div class="at-work">
    ${COLUMNS.map(({ name, holds }) => {
      const its = rows.filter(({ progress }) => holds.some((one) => one === progress.is))
      const [first, ...others] = its
      if (first === undefined) return false

      const isSaidOnce = others.length > 0 && others.every(({ reads }) => reads === first.reads)
      return html`<div>
        <h3>${name}</h3>
        ${isSaidOnce && html`<p class="of-all">${first.stands}</p>`}
        <ul>
          ${its.map(({ stands, draw }) => draw(!isSaidOnce && stands))}
        </ul>
      </div>`
    })}
  </div>`
