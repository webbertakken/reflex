/** The time zone of whoever reads: docs/specs/004-interface-design/parts.md, "The text". */
export const ReaderZone = {
  /** The one that their cookie names, whether there is such a zone or not. */
  of: (cookies: string | null): string | null =>
    /(?:^|;) ?reflex-zone=([\w+/-]{1,64})(?:;|$)/.exec(cookies ?? '')?.[1] ?? null,
} as const
