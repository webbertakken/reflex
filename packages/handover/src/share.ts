export const Share = {
  /** As in `72 %`. A part of something is never none of it, nor all. */
  says: (share: number): string => `${Math.min(99, Math.max(1, Math.round(100 * share)))} %`,
} as const
