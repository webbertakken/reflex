import { Day } from '@reflex/counting'

const NAME = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' })

export const Months = {
  of: (now: number): number => Day.month(Day.of(new Date(now))),

  /** As in `November`, and `November 2025` once that could be mistaken. */
  name: (month: number, now: number): string => {
    const name = NAME.format(Day.begins(Day.firstOf(month)))
    return Months.of(now) - month < 12 ? name : `${name} ${Math.floor(month / 12)}`
  },
} as const
