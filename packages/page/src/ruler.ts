import type { OnRuler } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** A ruler ends at twice the budget, so the budget is in the middle of each. */
const [BUDGET, END] = [100, 200]

const across = (is: number): number => Math.round(Math.min(2, is) * BUDGET)

/** How far something goes, with what is beyond its budget apart: docs/specs/004-interface-design/parts.md, "The ruler". */
export const rulerOf = ({ is, isBound, rounds }: OnRuler, budget: string): Html => {
  const at = across(is)
  const strokes = (isOver: boolean): string =>
    rounds
      .filter((one) => one > 1 === isOver)
      .map((one) => `M${across(one)} 0V22`)
      .join('')
  return html`<div class="ruler">
    <svg viewBox="0 0 ${END} 40" preserveAspectRatio="none" aria-hidden="true">
      <path class="track" d="M0 33H${END}" />
      <path class="${isBound ? 'at-most' : 'far'}" d="M0 33H${Math.min(at, BUDGET)}" />
      ${at > BUDGET && html`<path class="beyond" d="M${BUDGET} 33H${at}" />`}
      <path class="stroke" d="${strokes(false)}" />
      <path class="stroke over" d="${strokes(true)}" />
      <path class="limit" d="M${BUDGET} 0V40" />
    </svg>
    <p>${budget}</p>
  </div>`
}

/** One among others, whose words say the same beside it. */
export const smallRulerOf = ({ is, isBound }: OnRuler): Html => {
  const at = across(is)
  return html`<svg
    class="ruler"
    viewBox="0 0 ${END} 40"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path class="track" d="M0 20H${END}" />
    <path class="${isBound ? 'at-most' : 'far'}" d="M0 20H${Math.min(at, BUDGET)}" />
    ${at > BUDGET && html`<path class="beyond" d="M${BUDGET} 20H${at}" />`}
    <path class="limit" d="M${BUDGET} 4V36" />
  </svg>`
}

/** Many on one ruler, each as a dot, for whoever only wants to know that all of them are far from the end. */
export const allOnRuler = (places: readonly number[]): Html =>
  html`<div class="ruler">
    <svg viewBox="0 0 ${END} 40" preserveAspectRatio="none" aria-hidden="true">
      <path class="track" d="M0 33H${END}" />
      <path class="dots-of" d="${places.map((one) => `M${across(one)} 33h0`).join('')}" />
      <path class="limit" d="M${BUDGET} 0V40" />
    </svg>
    <p>budget</p>
  </div>`
