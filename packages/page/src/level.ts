import type { Level } from '@reflex/lines'
import { html, type Html } from './html.ts'
import { signOf } from './sign.ts'

const CALLED = { error: 'Error', warn: 'Warning', info: 'Info', debug: 'Debug' } as const

/** A level as a person calls it, and as it is drawn. Info has no sign, for nearly every line is that. */
export const LevelSign = {
  called: (level: Level): string => CALLED[level],

  of: (level: Level): Html | false => {
    if (level === 'error') return signOf('over')
    return level === 'warn' && signOf('over once')
  },
} as const

/** The beginning of a row of a line: its shape in a place of its own, and its word before what the line says. */
export const levelOf = (level: Level): { readonly sign: Html; readonly word: Html | false } => ({
  sign: html`<span class="level">${LevelSign.of(level)}</span>`,
  word: level !== 'info' && html`<b class="grave">${LevelSign.called(level)}</b> `,
})
