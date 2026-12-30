import type { Level } from '@reflex/lines'
import type { Html } from './html.ts'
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
