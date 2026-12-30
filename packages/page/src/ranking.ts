import type { Broken, CameFor, PageSeen, PartSeen } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { foldOf } from './in-part.ts'

const DIGITS = new Intl.NumberFormat('en-GB')

/** What is not repaired yet on a page, and the way to it. */
const brokenOf = (project: string, { number, says }: Broken): Html =>
  html`<a class="broken" href="/${project}/${number}"
    ><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1l7.5 14H.5z" /></svg>${says}</a
  >`

/** How long a bar is, beside the longest of its list. */
const barOf = (count: number, most: number): Html =>
  html`<svg class="share" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
    <rect width="${Math.max(1, Math.round((100 * count) / most))}" height="10" />
  </svg>`

const seenOf = (
  project: string,
  { name, within, at, visits, broken }: PageSeen,
  most: number,
): Html =>
  html`<div class="seen">
    <span class="what"
      ><a href="/${project}/happened/${at}">${name}</a
      >${within && html` <small>${within}</small>`}${broken && brokenOf(project, broken)}</span
    >
    ${barOf(visits, most)}<b>${DIGITS.format(visits)}</b>
  </div>`

const partOf = (project: string, part: PartSeen, most: number): Html =>
  html`<li>
    ${seenOf(project, part, most)}${
      part.pages.length > 0 &&
      html`<ul>
        ${part.pages.map((page) => html`<li>${seenOf(project, page, most)}</li>`)}${
          part.more !== null && html`<li class="others">${part.more}</li>`
        }
      </ul>`
    }
  </li>`

/** The pages of a site by their visits, each within its part: docs/specs/004-interface-design/parts.md, "The ranking". */
export const rankingOf = (
  project: string,
  { says, within, parts, more, several }: CameFor,
  /** Whether the pages are what it is there for, or only where somebody presses something. */
  isForItsPages: boolean,
): Html => {
  const most = Math.max(...parts.map(({ visits }) => visits))
  const drawn = html`<ul>
      ${parts.map((part) => partOf(project, part, most))}
    </ul>
    ${more !== null && html`<p class="quiet">${more}</p>`}
    ${several !== null && html`<p class="quiet">${several}</p>`}`
  return isForItsPages
    ? html`<section class="came-for" aria-labelledby="came-for">
        <h2 id="came-for">What people came for <span>visits ${within}</span></h2>
        ${drawn}
      </section>`
    : html`<div class="came-for">
        ${foldOf('came-for', 'Which pages were opened', `By visits ${within}: ${says}`, drawn)}
      </div>`
}
