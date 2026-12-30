import type { LinePieces } from '@reflex/handover'
import type { Level } from '@reflex/lines'
import { html, type Html } from './html.ts'
import { LevelSign } from './level.ts'

/** What a line says in one row: its level where that is grave, its part, its words and its fields. */
export const lineSaidOf = ({
  level,
  part,
  said,
  fields,
  more,
}: LinePieces & { readonly level: Level }): Html =>
  html`${level !== 'info' && html`<b class="grave">${LevelSign.called(level)}</b> `}<i>${part}</i>${said}${fields.map(({ name, value }) => html` <i>${name}</i> <span>${value}</span>`)}${
    more > 0 && html` <i>+${more} ${more === 1 ? 'row' : 'rows'}</i>`
  }`
