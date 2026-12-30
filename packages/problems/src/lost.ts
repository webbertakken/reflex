const NOBODY = 'nobody '

/** What somebody lost by an error, in the words of the makers: docs/specs/006-counting/names.md, "A step". */
export const Lost = {
  /** Whether the makers say that nobody notices what goes wrong there. */
  isByNobody: (harm: string | null): boolean => harm?.startsWith(NOBODY) === true,

  /** As in `somebody could not open a room`, and `nobody noticed, for it runs again in an hour`. */
  says: (harm: string): string => (harm.startsWith(NOBODY) ? harm : `somebody ${harm}`),
} as const
