/** What an agent says to whoever reported something, as options of the command that ends it. */
export type ReportEnd = {
  readonly tell?: string
  readonly points?: string
  readonly picture?: string
}

export const REPORT_OPTIONS = {
  tell: { type: 'string' },
  points: { type: 'string' },
  picture: { type: 'string' },
} as const

/** The commands that end a report: docs/specs/016-reports/reports.md, "The answer". */
export const ReportEnd = {
  /** Why a command has no such option, or null when all is well. */
  misused: (name: string, { tell, points, picture }: ReportEnd): string | null => {
    const isEnd = name === 'done' || name === 'decline'
    if (!isEnd) {
      const isPlain = [tell, points, picture].every((option) => option === undefined)
      return isPlain ? null : 'Only done and decline have --tell, --points and --picture.'
    }
    if (tell === undefined) {
      if (name === 'decline')
        return 'decline needs --tell, with the reason for whoever reported it.'
      return (points ?? picture) === undefined
        ? null
        : '--points and --picture go with --tell, the words to whoever reported it.'
    }
    if (points === undefined) return null
    if (name === 'decline') return 'Only done has --points.'
    return /^[123]$/.test(points) ? null : '--points is 1, 2 or 3.'
  },

  /** What goes along with the act. */
  fields: (
    { tell, points }: ReportEnd,
    piped: string,
  ): { readonly tell?: string; readonly points?: number } => ({
    ...(tell !== undefined && { tell: tell === '-' ? piped : tell }),
    ...(points !== undefined && { points: Number(points) }),
  }),
} as const
