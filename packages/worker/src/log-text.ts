import { WITHIN } from '@reflex/handover'
import type { LogPage, LogQuestion } from '@reflex/ledger'
import type { LinesQuestion } from './lines-question.ts'

/** Log lines as an agent asks for them and reads them: docs/specs/011-logs/logs.md. */
export const LogText = {
  /** Without a time, all that is kept is meant. */
  question: ({ within, since, ...asked }: LinesQuestion, now: number): LogQuestion => ({
    ...asked,
    since: since ?? (within === null ? null : now - WITHIN[within].long),
  }),

  of: ({ lines, olderThan }: LogPage, query: URLSearchParams): string => {
    if (lines.length === 0) return 'No line is like that.\n'

    const older = new URLSearchParams([...query].filter(([name]) => name !== 'olderThan'))
    return [
      ...(olderThan === null ? [] : [`Older lines: ?${older}&olderThan=${olderThan}`]),
      ...lines.map(
        ({ at, level, from, line }) => `${new Date(at).toISOString()} ${level} ${from}: ${line}`,
      ),
      '',
    ].join('\n')
  },
} as const
