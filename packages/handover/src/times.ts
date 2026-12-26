import { Day, Period } from '@reflex/counting'

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' })
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

const monthOf = (day: Day): number => Day.month(day)

/** As in `November`, `the week of 23 November` and `30 November`, in the time of UTC. */
const name = (period: Period, now: number): string => {
  const { from } = Period.days(period)
  const said = ('month' in period ? MONTH : DATE).format(Day.begins(from))
  const today = monthOf(Day.of(new Date(now)))
  // A year later its name alone could be mistaken.
  const year = today - monthOf(from) < 12 ? '' : ` ${Day.toText(from).slice(0, 4)}`
  return `${'week' in period ? 'the week of ' : ''}${said}${year}`
}

/** What people call the times in which users are counted. */
export const Times = {
  name,

  /** As in `in November` and `on 30 November`. */
  within: (period: Period, now: number): string =>
    `${'day' in period ? 'on' : 'in'} ${name(period, now)}`,
} as const
