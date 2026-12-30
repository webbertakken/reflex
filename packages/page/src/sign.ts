import type { MeasuredTurned, MeasurementRow } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** How a measurement stands, or what it did. */
export type Sign = MeasurementRow['state'] | MeasuredTurned['mark']

/** Each has a shape of its own, so that nobody has to tell them by their colour. */
const SIGNS: Readonly<Record<Sign, readonly [tone: string, shape: Html | 'full' | 'hollow']>> = {
  over: ['bad', html`<path class="full" d="M8 1.5 15 14H1z" />`],
  'over once': ['bad', html`<path d="M8 2.5 14 13.5H2z" />`],
  'too close': ['you', html`<circle cx="8" cy="8" r="6" stroke-dasharray="2.4 2.3" />`],
  worse: ['', html`<path d="M8 2v7.5M8 13.6v.1" />`],
  moved: ['', html`<path d="M2.5 5.5h11M2.5 10.5h11M10.5 2.5l-5 11" />`],
  better: ['good', html`<path d="M2.5 8.5l3.7 4 7.3-9" />`],
  back: ['good', html`<circle class="full" cx="8" cy="8" r="6.5" />`],
  // Most are one of these two, so they are small on the wire as well.
  within: ['faint', 'full'],
  kept: ['faint', 'hollow'],
}

export const toneOf = (sign: Sign): string => SIGNS[sign][0]

/** The shape before words that say the same: docs/specs/015-measurements/measurements.md, "On the pages". */
export const signOf = (sign: Sign): Html => {
  const [tone, shape] = SIGNS[sign]
  if (typeof shape === 'string') return html`<i class="dot ${tone} ${shape}"></i>`
  return html`<svg class="sign ${tone}" viewBox="0 0 16 16" aria-hidden="true">${shape}</svg>`
}
