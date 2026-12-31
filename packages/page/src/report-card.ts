import type { PictureShown, Thing } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** Small, and whole behind a press. */
export const pictureOf = ({ at, says }: PictureShown): Html =>
  html`<a class="shot" href="${at}"><img src="${at}" alt="${says}" loading="lazy" /></a>`

/** What somebody reported as a card shows it: their own words, and what they saw. */
export const reportedOf = ({ report }: Thing): Html | false =>
  report !== undefined &&
  (report.words !== null || report.picture !== null) &&
  html`<div class="reported">
    ${report.words !== null && html`<p><q>${report.words}</q></p>`}
    ${report.picture && pictureOf(report.picture)}
  </div>`
