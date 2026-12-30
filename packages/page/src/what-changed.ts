import type { ProjectPage } from '@reflex/handover'
import { many, markedBy } from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

type Changed = NonNullable<ProjectPage['changed']>

/** How much of it came before and now, one bar over the other. */
const barsOf = ({ verdict, counts: { now, was } }: Changed['events'][number]): Html => {
  const before = Number(was)
  const wide = (count: number) => ((100 * count) / Math.max(1, now, before)).toFixed(1)
  return html`<svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
    <rect class="was" width="${wide(before)}" height="9" />
    <rect class="is-now ${verdict}" y="13" width="${wide(now)}" height="9" />
  </svg>`
}

/** What came more or less often than before, and since when: docs/specs/004-interface-design/parts.md, "What changed". */
export const changedOf = (project: string, { span, within, says, events }: Changed): Html =>
  html`<section class="changed" aria-labelledby="what-changed">
    <h2 id="what-changed">
      What changed
      <span>${within}</span>
    </h2>
    ${events.length === 0 && html`<p>${Sentence.plain(says)}</p>`}
    <ul>
      ${events.map((one) => {
        const { name, means, madeOf, at, verdict, counts, how, since } = one
        const told = madeOf === null ? means : `${madeOf}.`
        return html`<li class="fast">
          <div>
            <h3>
              ${markedBy(verdict)}${at === null ? name : html`<a href="/${project}/happened/${at}?days=${span}">${name}</a>`}
            </h3>
            ${told !== null && html`<p>${told}</p>`}
          </div>
          <b>${many(counts.now)}</b>
          <div>
            ${barsOf(one)}
            <p>was ${many(Number(counts.was))}</p>
          </div>
          <p class="word">${how}<small>${Sentence.plain(since)}</small></p>
        </li>`
      })}
    </ul>
  </section>`
