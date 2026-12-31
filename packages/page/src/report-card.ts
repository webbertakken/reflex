import type { PictureShown, ProblemPage, Thing } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** Small, and whole behind a press. */
export const pictureOf = ({ at, says }: PictureShown): Html =>
  html`<a class="shot" href="${at}"><img src="${at}" alt="${says}" loading="lazy" /></a>`

/** Who wrote about one thing, each with the way to their words. */
export const wroteOf = (project: string, wrote: ProblemPage['wrote']): Html =>
  html`<ul class="wrote-it">
    ${wrote.map(
      ({ number, title, name }) =>
        html`<li>
          <a href="/${project}/reports/${number}"><q>${title}</q></a>
          <span class="faint">${name}</span>
        </li>`,
    )}
  </ul>`

/** What somebody reported as a card shows it: their own words, and what they saw. */
export const reportedOf = ({ report }: Thing): Html | false =>
  report !== undefined &&
  (report.words !== null || report.picture !== null) &&
  html`<div class="reported">
    ${report.words !== null && html`<p><q>${report.words}</q></p>`}
    ${report.picture && pictureOf(report.picture)}
  </div>`
