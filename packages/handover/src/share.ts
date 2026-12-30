export const Share = {
  /** As in `72 %`. Of what others are a part of as well, a part is never none of it, nor all. */
  says: (share: number): string =>
    share === 1 ? '100 %' : `${Math.min(99, Math.max(1, Math.round(100 * share)))} %`,
} as const
