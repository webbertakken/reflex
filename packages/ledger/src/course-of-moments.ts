import { Course, Day } from '@reflex/counting'

const HOUR = 3_600_000
const IN_A_DAY = 24

/** So many in the hour that began at a moment. */
export type InHour = { readonly began: number; readonly count: number }

const backwards = (from: ReadonlyMap<number, number>, many: number): readonly number[] =>
  Array.from({ length: many }, (_, nth) => from.get(many - 1 - nth) ?? 0)

/** The course of what is kept by the hour in which it came, for whoever tells it by the day or by the hour. */
export const courseOf = (each: readonly InHour[], now: number): Course => {
  const running = Math.floor(now / HOUR)
  const today = Day.of(new Date(now))
  const [days, hours] = [new Map<number, number>(), new Map<number, number>()]
  const until = { 0: 0, 1: 0, 7: 0, 30: 0 }
  for (const { began, count } of each) {
    const [hour, day] = [Math.floor(began / HOUR), Day.of(new Date(began))]
    const ago = today - day
    days.set(ago, (days.get(ago) ?? 0) + count)
    hours.set(running - hour, (hours.get(running - hour) ?? 0) + count)
    const isBefore = hour % IN_A_DAY < running % IN_A_DAY
    if (isBefore && (ago === 0 || ago === 1 || ago === 7 || ago === 30)) until[ago] += count
  }
  return {
    days: backwards(days, Course.days),
    untilHour: until,
    hours: backwards(hours, Course.hours + 1),
    year: Array.from({ length: Course.weeks }, (_, nth) => {
      const last = 7 * (Course.weeks - 1 - nth)
      return Array.from({ length: 7 }, (__, day) => days.get(last + day) ?? 0).reduce(
        (sum, count) => sum + count,
        0,
      )
    }),
  }
}
