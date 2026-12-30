import type { CameFor, PageSeen, PartSeen } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { foldOf } from './in-part.ts'

const DIGITS = new Intl.NumberFormat('en-GB')

/** Beside a page on which something is not repaired yet. */
const BROKEN = html`<svg
  class="broken"
  viewBox="0 0 16 16"
  role="img"
  aria-label="An error came here"
>
  <path d="M8 1l7.5 14H.5z" />
</svg>`

/** How long a bar is, beside the longest of its list. */
const barOf = (count: number, most: number): Html =>
  html`<svg class="share" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
    <rect width="${Math.max(1, Math.round((100 * count) / most))}" height="10" />
  </svg>`

const seenOf = (
  all: string,
  { name, within, at, visits, isBroken }: PageSeen,
  most: number,
): Html =>
  html`<div class="seen">
    <span class="what"
      ><a href="${all}/${at}">${name}</a
      >${isBroken && BROKEN}${within && html` <small>${within}</small>`}</span
    >
    ${barOf(visits, most)}<b>${DIGITS.format(visits)}</b>
  </div>`

const partOf = (all: string, part: PartSeen, most: number): Html =>
  html`<li>
    ${seenOf(all, part, most)}${
      part.pages.length > 0 &&
      html`<ul>
        ${part.pages.map((page) => html`<li>${seenOf(all, page, most)}</li>`)}${
          part.more !== null && html`<li class="others">${part.more}</li>`
        }
      </ul>`
    }
  </li>`

/** The pages of a site by their visits, each within its part: docs/specs/004-interface-design/parts.md, "The ranking". */
export const rankingOf = (
  project: string,
  { says, within, parts, more }: CameFor,
  /** Whether the pages are what it is there for, or only where somebody presses something. */
  isForItsPages: boolean,
): Html => {
  const most = Math.max(...parts.map(({ visits }) => visits))
  const all = `/${project}/happened`
  const drawn = html`<ul>
      ${parts.map((part) => partOf(all, part, most))}
    </ul>
    ${more !== null && html`<p class="quiet">${more}</p>`}`
  return isForItsPages
    ? html`<section class="came-for" aria-labelledby="came-for">
        <h2 id="came-for">What people came for <span>visits ${within}</span></h2>
        ${drawn}
      </section>`
    : html`<div class="came-for">
        ${foldOf('came-for', 'Which pages were opened', says, drawn)}
      </div>`
}
