import type { Verdict } from '@reflex/handover'
import { html, type Html } from './html.ts'

export const toneOf = (verdict: Verdict | null | undefined): 'bad' | 'good' | 'ink' => {
  if (verdict === 'worse') return 'bad'
  return verdict === 'better' ? 'good' : 'ink'
}

/** From the top, where a hundred is the foot. */
const downOf = (count: number, most: number): number => Math.round(97 - (90 * count) / most)

/** Where the known days lie, as far as each follows on the one before it. */
const runsIn = (values: readonly (number | null)[]): readonly (readonly [number, number][])[] =>
  values.reduce<readonly (readonly [number, number][])[]>((runs, value, day) => {
    if (value === null) return runs
    const last = runs.at(-1)
    const follows = last?.at(-1)?.[0] === day - 1
    const point: [number, number] = [day, value]
    return follows && last ? [...runs.slice(0, -1), [...last, point]] : [...runs, [point]]
  }, [])

/** What the first and the last place of a line are called, for it has no room for words itself. */
export const endsOf = ([from, to]: readonly [string, string]): Html =>
  html`<p class="ends"><span class="scale">${from}</span><span class="scale">${to}</span></p>`

/** A line that begins at nought and has a gap where nobody knows. Null of fewer than two days that are known. */
export const lineWithGaps = (
  values: readonly (number | null)[],
  says: string,
  /** Up to where it is good, which has a mark, or null. */
  good: number | null,
): Html | null => {
  const known = values.filter((value) => value !== null)
  if (known.length < 2) return null

  const most = Math.max(...known, good ?? 0)
  const path = runsIn(values)
    .map(
      (run) =>
        `M${run.map(([day, value]) => `${day} ${downOf(value, most)}`).join('L')}${run.length === 1 ? 'h0' : ''}`,
    )
    .join('')
  return html`<svg
    class="line gaps tall"
    viewBox="0 0 ${values.length - 1} 100"
    preserveAspectRatio="none"
    role="img"
    aria-label="${says}"
  >
    ${good !== null && html`<path class="good-up-to" d="M0 ${downOf(good, most)}H${values.length - 1}" />`}
    <path d="${path}" />
  </svg>`
}
