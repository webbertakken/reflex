import { html, type Html } from './html.ts'

const WIDE = 100

/** How much of a proof is there, for who sees it. The words beside it say the same. */
export const proofBar = (share: number): Html =>
  html`<svg class="proof" viewBox="0 0 ${WIDE} 6" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 3H${WIDE}" />
    <path class="there" d="M0 3H${Math.round(share * WIDE)}" />
  </svg>`
