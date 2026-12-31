import type { Mark } from '@reflex/handover'
import { html, type Html } from './html.ts'

const RING = html`<circle cx="8" cy="8" r="6.6" />`

const FULL = html`<circle cx="8" cy="8" r="6.6" class="full" />`

/** A ring that is filled by thirds, from the top on and clockwise. */
const THIRDS: Readonly<Record<string, Html | null>> = {
  'proof 1 of 3': html`<path d="M8 8V1.4A6.6 6.6 0 0 1 13.7 11.3Z" />`,
  'proof 2 of 3': html`<path d="M8 8V1.4A6.6 6.6 0 1 1 2.3 11.3Z" />`,
}

/** How far a repair is proven, or nothing when that has only begun. */
export const thirdsOf = (mark: Mark): Html | null | undefined => THIRDS[mark]

const INSIDE: Readonly<Record<string, Html | null>> = {
  ...THIRDS,
  proven: FULL,
  'only counted': FULL,
  closed: FULL,
  failed: html`<path d="M3.4 12.6 12.6 3.4" />`,
  'needs a person': html`<circle cx="8" cy="8" r="2.2" class="full" />`,
}

const COLOURS: Readonly<Record<string, string>> = {
  proven: 'good',
  failed: 'bad',
  'needs a person': 'you',
}

/** How something is known, before the words that say so: parts.md, "The mark". What can wait has no colour. */
export const markOf = (mark: Mark, canWait = false): Html =>
  html`<svg
    class="mark ${canWait ? '' : (COLOURS[mark] ?? '')}"
    viewBox="0 0 16 16"
    aria-hidden="true"
  >
    ${RING}${INSIDE[mark]}
  </svg>`
