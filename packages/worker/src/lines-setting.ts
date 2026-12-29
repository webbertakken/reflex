const DAY = 86_400_000
const GIGABYTE = 1024 ** 3

/** A variable as a Worker has it. `workerd` gives one that nobody set as null. */
export type Told = string | null | undefined

export type LinesSetting = {
  /** For how many milliseconds a line is kept. */
  readonly keptFor: number
  /** How many bytes a project may take before its oldest day of lines goes. */
  readonly mostBytes: number
  /** The names of what was told and cannot be. */
  readonly wrong: readonly string[]
}

const numberOf = (told: Told, most: number, otherwise: number): number | null => {
  if (!told) return otherwise
  return /^[1-9]\d*$/.test(told) && Number(told) <= most ? Number(told) : null
}

/** For how long log lines are kept, and in how much room: docs/specs/011-logs/logs.md, "How long". */
export const LinesSetting = {
  read: (told: {
    readonly REFLEX_LINES_DAYS?: Told
    readonly REFLEX_LINES_GB?: Told
  }): LinesSetting => {
    const days = numberOf(told.REFLEX_LINES_DAYS, 365, 30)
    const gigabytes = numberOf(told.REFLEX_LINES_GB, 10_000, 50)
    return {
      keptFor: (days ?? 30) * DAY,
      mostBytes: (gigabytes ?? 50) * GIGABYTE,
      wrong: [
        ...(days === null ? ['REFLEX_LINES_DAYS'] : []),
        ...(gigabytes === null ? ['REFLEX_LINES_GB'] : []),
      ],
    }
  },
} as const
