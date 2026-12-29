import type { Release, Verdict } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** What a line shows of the last days, of which the running one is the last. */
export type Line = {
  readonly days: readonly number[]
  /** So many of them are what the page is about. */
  readonly span: number
  /** What came of it, and since when, for something that changed. */
  readonly changed?: { readonly verdict: Verdict; readonly beganDaysAgo: number } | null
  /** Where a version came out. */
  readonly releases?: readonly Release[]
}

/** The narrowest place for a large line, how wide a letter of a version is, and what is free between two. */
const NARROWEST = 320
const LETTER = 7.8
const FREE = 10

/** Where the large line stands within its picture, whose names are above it and whose days are below. */
const [HEAD, HEIGHT, FOOT] = [20, 128, 24]

/** A page about more days than this goes by the week. */
const MOST_DAYS = 30

const DIGEST = /^[\da-f]{40}$/

/** A digest of a commit is known by its first letters, as git has it. */
const nameOf = ({ says }: Release): string => (DIGEST.test(says) ? says.slice(0, 7) : says)

export const toneOf = (verdict: Verdict | null | undefined): 'bad' | 'good' | 'ink' => {
  if (verdict === 'worse') return 'bad'
  return verdict === 'better' ? 'good' : 'ink'
}

/** From the top, where a hundred is the foot. */
const downOf = (count: number, most: number): number => Math.round(97 - (90 * count) / most)

/** The lines alone, which are stretched to whatever place they have. */
const linesOf = ({ days, span, changed, releases = [] }: Line): Html => {
  const [all, most] = [days.length, Math.max(...days, 1)]
  /** Each day is one step from the one before it, which takes half of the bytes that its place would. */
  const path = (from: number, to: number): string => {
    const at = days.slice(from, to + 1).map((count) => downOf(count, most))
    const steps = at.slice(1).map((down, nth) => {
      const by = down - Number(at[nth])
      return `1${by < 0 ? '' : ' '}${by}`
    })
    return `M${from} ${at[0]}l${steps.join(' ')}`
  }

  const last = all - 2
  const starts = Math.max(0, all - span)
  // What the page is about begins between two days, and today alone between it and yesterday.
  const edge = Math.max(0, starts - 0.5)
  const turns = changed ? Math.max(0, all - 2 - changed.beganDaysAgo) : last
  const tone = changed && toneOf(changed.verdict)
  return html`<path class="span" d="M${edge} 0H${all - 1}V100H${edge}z" />${releases.map(
      ({ daysAgo }) => html`<path class="rel" d="M${all - 1 - daysAgo} 0V100" />`,
    )}${starts > 0 && html`<path class="old" d="${path(0, Math.min(starts, last))}" />`}${
      turns > starts && html`<path d="${path(starts, turns)}" />`
    }${turns < last && html`<path class="${tone}" d="${path(Math.max(starts, turns), last)}" />`}<path
      class="run ${turns < all - 1 && tone}"
      d="${path(last, last + 1)}"
    />`
}

/** A line beside a name, which says nothing that the numbers beside it do not. Null of a single day. */
export const lineOf = (line: Line): Html | null =>
  line.days.length < 2
    ? null
    : html`<svg
        class="line"
        viewBox="0 0 ${line.days.length - 1} 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        ${linesOf(line)}
      </svg>`

/** The versions whose names have room, for a busy project has more than anybody could read. */
const withRoom = ({ days, changed, releases = [] }: Line): readonly Release[] => {
  const aDay = NARROWEST / (days.length - 1)
  const isOfChange = ({ daysAgo }: Release): number =>
    Number([0, 1].includes(daysAgo - Number(changed?.beganDaysAgo)))
  return releases
    .toSorted((one, other) => isOfChange(other) - isOfChange(one) || one.daysAgo - other.daysAgo)
    .reduce<readonly Release[]>((kept, one) => {
      const isFree = kept.every((other) => {
        const letters = (nameOf(one).length + nameOf(other).length) / 2
        return Math.abs(one.daysAgo - other.daysAgo) * aDay >= letters * LETTER + FREE
      })
      return isFree ? [...kept, one] : kept
    }, [])
}

/** The same large, with the versions by name: parts.md, "A line of days". Null of a single day. */
export const largeLineOf = (line: Line, says: string): Html | null => {
  const { days, span } = line
  if (days.length < 2) return null

  const [step, last] =
    span > MOST_DAYS ? (['week', 'this week'] as const) : (['day', 'today, until now'] as const)

  const [all, releases] = [days.length, withRoom(line)]
  const ends = HEAD + (HEIGHT * downOf(Number(days.at(-1)), Math.max(...days, 1))) / 100
  return html`<svg
    class="line large"
    height="${HEAD + HEIGHT + FOOT}"
    role="img"
    aria-label="${says}"
  >
    <svg
      y="${HEAD}"
      height="${HEIGHT}"
      viewBox="0 0 ${line.days.length - 1} 100"
      preserveAspectRatio="none"
    >
      ${linesOf({ ...line, releases })}
    </svg>
    <g class="v">
      ${releases.map((one) => {
        const place = Math.round(1000 * (1 - one.daysAgo / (all - 1))) / 10
        const anchor = place < 8 ? 'start' : place > 92 ? 'end' : 'middle'
        return html`<text class="scale" x="${place}%" y="13" text-anchor="${anchor}"
          >${nameOf(one)}</text
        >`
      })}
    </g>
    <circle cx="100%" cy="${ends.toFixed(1)}" r="4" />
    <text class="scale" y="${HEAD + HEIGHT + FOOT - 5}">
      ${all - 1} ${step}${all > 2 && 's'} ago
    </text>
    <text class="scale" x="100%" y="${HEAD + HEIGHT + FOOT - 5}" text-anchor="end">${last}</text>
  </svg>`
}
