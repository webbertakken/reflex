/** What broke, for the log alone. */
export const whyOf = (error: unknown): string =>
  error instanceof Error ? `${error.stack}` : String(error)
