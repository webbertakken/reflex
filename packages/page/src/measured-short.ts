import type { Wording } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'
import { section } from './table.ts'

/** What is measured in a project in one sentence, which leads to all of it. */
export const measuredOf = (project: string, measured: Wording | null): Html | null =>
  measured &&
  section(
    'what-is-measured',
    'What is measured',
    html`<p>${Sentence.plain(measured)}</p>
      <p class="more"><a href="/${project}/measured">All that is measured here</a></p>`,
  )
