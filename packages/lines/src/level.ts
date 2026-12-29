/** How grave a log line is, each graver than the one before. */
export type Level = 'debug' | 'info' | 'warn' | 'error'

const ALL = ['debug', 'info', 'warn', 'error'] as const satisfies readonly Level[]

export const Level = {
  all: ALL,

  /** Warnings and errors: only these make a fault. */
  isGrave: (level: Level): boolean => level === 'warn' || level === 'error',

  rank: (level: Level): number => ALL.indexOf(level),
} as const
