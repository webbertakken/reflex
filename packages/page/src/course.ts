import { html, type Html } from './html.ts'

const [WIDE, HIGH] = [96, 22]

const rounded = (length: number): number => Math.round(length * 10) / 10

/** How often something came in each part of a time, as a line without an axis. */
export const courseOf = (course: readonly number[]): Html => {
  const most = Math.max(1, ...course)
  const points = course.map(
    (came, nth) =>
      `${rounded((nth / (course.length - 1)) * WIDE)},${rounded(HIGH - 1 - (came / most) * (HIGH - 2))}`,
  )
  return html`<svg
    class="course"
    viewBox="0 0 ${WIDE} ${HIGH}"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <polyline points="${points.join(' ')}" />
  </svg>`
}
