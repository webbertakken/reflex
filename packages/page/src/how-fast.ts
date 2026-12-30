import type { HowFast, OnScale } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { foldOf } from './in-part.ts'

const ZONES = ['good', 'between', 'poor'] as const

const SAYS = { good: 'Good', 'could be better': 'Could be better', poor: 'Poor' } as const

const TURNED = { worse: 'slower than before', better: 'faster than before' } as const

const rowOf = (project: string, one: OnScale): Html => {
  const { name, means, now, was, rating, verdict, place, bounds } = one
  const turned = verdict === null || was === null ? null : `${TURNED[verdict]}, was ${was}`
  return html`<li class="fast">
    <div>
      <h3><a href="/${project}/happened/${encodeURIComponent(name)}?days=7">${name}</a></h3>
      <p>${means}</p>
    </div>
    <b>${now}</b>
    <div class="scale-of" aria-hidden="true">
      <svg viewBox="0 0 300 20" preserveAspectRatio="none">
        ${ZONES.map(
          (zone, nth) =>
            html`<rect class="${zone}" x="${nth * 100 + 1}" y="6" width="98" height="8" />`,
        )}
      </svg>
      <svg class="here" height="20">
        <rect
          x="${(100 * place).toFixed(1)}%"
          width="5"
          height="20"
          rx="2"
          transform="translate(-2.5)"
        />
      </svg>
      <p><span>${bounds[0]}</span><span>${bounds[1]}</span></p>
    </div>
    <p class="word is-${rating.replaceAll(' ', '-')}">
      ${SAYS[rating]}${turned !== null && html`<small>${turned}</small>`}
    </p>
  </li>`
}

const listOf = (project: string, all: readonly OnScale[]): Html =>
  html`<ul>
    ${all.map((one) => rowOf(project, one))}
  </ul>`

/** Each timing that is worth a look, as a place between good and poor: docs/specs/004-interface-design/parts.md, "The scale". */
export const fastOf = (project: string, { within, first, rest, says }: HowFast): Html => {
  // With nothing that is worth a look it is there for whoever asks.
  if (first.length === 0) {
    return foldOf('how-fast', 'How fast it is', String(says), listOf(project, rest))
  }
  return html`<section class="how-fast" aria-labelledby="how-fast">
    <h2 id="how-fast">How fast it is <span>${within}, and one of four took longer</span></h2>
    ${listOf(project, first)}
    ${
      says !== null &&
      html`<details class="unused">
        <summary>${says}</summary>
        ${listOf(project, rest)}
      </details>`
    }
  </section>`
}
