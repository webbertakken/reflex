import type { Progress } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'

/** What agents do with a problem, in the order in which somebody asks for it. */
const COLUMNS = [
  { name: 'Working now', holds: ['working', 'silent', 'waiting'] },
  { name: 'Being watched', holds: ['watched'] },
  { name: 'Held', holds: ['held'] },
] as const satisfies readonly { name: string; holds: readonly Progress['is'][] }[]

const RING = html`<svg class="turning" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M8 2a6 6 0 1 1-6 6" />
</svg>`

const TICK = html`<svg class="tick" viewBox="0 0 16 16" aria-hidden="true">
  <circle cx="8" cy="8" r="7.5" />
  <path d="M4.8 8.3l2.3 2.3 4.2-4.8" />
</svg>`

const WIDE = 100

/** How much of the proof is there, for who sees it. The words beside it say the same. */
const barOf = (share: number): Html =>
  html`<svg class="proof" viewBox="0 0 ${WIDE} 6" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 3H${WIDE}" />
    <path class="there" d="M0 3H${Math.round(share * WIDE)}" />
  </svg>`

/** How far it is, by a sign that nobody has to read, and in words. */
const farOf = (progress: Progress, stands: Html): Html => {
  if (progress.is === 'watched')
    return html`<div class="far">
      ${barOf(progress.share)}
      <p>${stands}</p>
    </div>`
  const sign = { working: RING, held: TICK, silent: '', waiting: '' }[progress.is]
  return html`<p class="far is-${progress.is}-now">${sign}${stands}</p>`
}

type Row = { readonly progress: Progress; readonly drawn: Html }

/** The row of a problem in its column: what broke, whose it is, and how far it is. */
export const workOf = (
  {
    says,
    stands,
    id,
    to,
    project,
    number,
    on,
  }: {
    readonly says: Html
    readonly stands: Html
    readonly id: string
    readonly to: string
    readonly project: string
    readonly number: string
    /** On which pages of a site it came, where its project is known already. */
    readonly on?: string | undefined
  },
  progress: Progress,
  more: Html,
): Html =>
  html`<li class="row work" id="${id}" data-state="${progress.is}">
    ${on === undefined && KnownBy.smallFace(project)}
    <div>
      <h4><a href="${to}">${says}</a></h4>
      <p class="quiet">
        ${on === undefined ? KnownBy.name(project) : `On ${on}`} <span class="id">${number}</span>
      </p>
      ${farOf(progress, stands)}${more}
    </div>
  </li>`

/** Each column that has something in it. */
export const columnsOf = (rows: readonly Row[]): Html =>
  html`<div class="at-work">
    ${COLUMNS.map(({ name, holds }) => {
      const its = rows.filter(({ progress }) => holds.some((one) => one === progress.is))
      return (
        its.length > 0 &&
        html`<div>
          <h3>${name}</h3>
          <ul>
            ${its.map(({ drawn }) => drawn)}
          </ul>
        </div>`
      )
    })}
  </div>`
