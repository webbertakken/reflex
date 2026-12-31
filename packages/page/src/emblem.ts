import type { Thing } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { linesOfIcon, type Icon } from './icons.ts'
import { thirdsOf } from './mark.ts'

/** What a ring says: it waits for this person, it is not settled yet, or it is. */
type Ring = 'dotted' | 'hollow' | 'solid'

export type Look = {
  /** The colour of the ground, by what it means: this person, nobody, or that it went well. */
  readonly ground: 'asks' | 'calm' | 'well'
  readonly ring: Ring
  readonly icon: Icon
}

/** How a state is recognised before it is read: docs/specs/004-interface-design/parts.md, "The state". */
export const Look = {
  asks: (icon: Icon): Look => ({ ground: 'asks', ring: 'dotted', icon }),
  calm: (ring: Ring, icon: Icon): Look => ({ ground: 'calm', ring, icon }),
  well: { ground: 'well', ring: 'solid', icon: 'tick' },
} as const satisfies Record<string, Look | ((...of: never[]) => Look)>

/** One that is being proven fills by thirds, from the first of them on. */
export const emblemOf = ({ ring, icon }: Look, mark?: Thing['mark']): Html => {
  const thirds = mark && thirdsOf(mark)
  return html`<svg class="emblem ${ring}" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="52" />
    ${
      thirds
        ? html`<g class="thirds" transform="translate(16 16) scale(5.5)">${thirds}</g>`
        : html`<g transform="translate(24 24) scale(3)">${linesOfIcon(icon)}</g>`
    }
  </svg>`
}
