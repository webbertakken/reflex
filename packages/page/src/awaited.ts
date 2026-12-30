import type { Awaits } from '@reflex/handover'
import { toCopy } from './beginning.ts'
import { html, type Html } from './html.ts'

/** Where nothing stands yet: how an agent sees to it that something does. */
export const awaitedOf = ({ says, words }: Awaits): Html =>
  html`<section class="awaited">
    <h2>Paste this to your agent</h2>
    <p>${says}</p>
    ${toCopy(words, 'The words for an agent')}
  </section>`

export const isAwaited = (within: Html): boolean => within.html.includes('class="awaited')
