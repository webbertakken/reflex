import { inWhole, Wording, type Chart } from '@reflex/handover'
import { html, type Html } from './html.ts'

const HOUR = 3_600_000

/** How many errors one dot can stand for. */
const SCALES = [1, 2, 3, 5, 8, 10] as const

/** How many hours a letter under a chart is wide, where the chart is at its smallest. */
const HOURS_OF_A_LETTER = 0.8

type Size = keyof typeof SIZES

/** How many dots stand in each hour, one kind on top of the other. */
type Columns = { readonly came: number[]; readonly missed: number[] }

const EVERY_SCALE = [1, 10, 100, 1000, 10_000].flatMap((ten) => SCALES.map((one) => one * ten))

/** The smallest number of errors by which the fullest hour fits in so many rows. */
export const scaleFor = (fullest: number, rows: number): number =>
  EVERY_SCALE.find((scale) => fullest / scale <= rows) ?? Math.ceil(fullest / rows)

const columnsOf = ({ came, missed }: Chart, scale: number): Columns => ({
  // An hour that had an error has a dot, however many errors one stands for.
  came: came.map((count) => (count === 0 ? 0 : Math.max(1, Math.round(count / scale)))),
  missed: inWhole(missed, scale),
})

/**
 * The columns of one kind of dot, each a line from its lowest to its highest dot. The style draws
 * such a line as dots, so a column takes ten bytes however many there are in it.
 */
const linesOf = (counts: readonly number[], rows: number, under: readonly number[]) =>
  counts
    .map((count, at) => {
      const lowest = rows - 1 - (under[at] ?? 0)
      const most = Math.min(count, lowest + 1)
      return most <= 0 ? '' : `M${at} ${lowest}v${(0.8 - most).toFixed(1)}`
    })
    .join('')

const isApart = (one: Label, other: Label): boolean =>
  Math.abs(one.at - other.at) > (HOURS_OF_A_LETTER * (one.says.length + other.says.length)) / 2 + 1

type Label = { readonly at: number; readonly says: string; readonly isVersion: boolean }

/** What stands under a chart. Of two that would touch, the first stays. */
const labelsOf = ({ from, came, marks }: Chart): readonly Label[] => {
  const now = came.length
  const named = marks.map(({ at, says }) => ({
    at: Math.min((at - from) / HOUR, now),
    says: Wording.text(says),
    isVersion: says.some(({ is }) => is === 'version'),
  }))
  return [{ at: now, says: 'now', isVersion: false }, ...named.toReversed()].reduce<Label[]>(
    (kept, label) => (kept.every((other) => isApart(label, other)) ? [...kept, label] : kept),
    [],
  )
}

const inPercent = (hours: number, all: number): string =>
  `${Math.round((10_000 * hours) / all) / 100}%`

/** How wide a letter of the scale is, at the least. */
const LETTER = 7

/** What a hollow dot is, where there is one: an error that was to be expected and did not come. */
const hollowOf = ({ missed }: Chart): string | null =>
  missed.some((count) => count >= 0.5) ? 'expected, none came' : null

const wordsOf = (chart: Chart, scale: number): Html => {
  const all = chart.came.length
  const labels = labelsOf(chart).map(({ at, says, isVersion }) => {
    const x = inPercent(at, all)
    const anchor = at < 2 ? 'start' : at > all - 1 ? 'end' : 'middle'
    return html`<line x1="${x}" x2="${x}" y1="139" y2="147" /><text
        x="${x}"
        y="162"
        text-anchor="${anchor}"
        ${isVersion ? html` class="v"` : ''}
        >${says}</text
      >`
  })
  const [unit, hollow] = [scale === 1 ? '1 error' : `${scale} errors`, hollowOf(chart)]
  const next = 27 + unit.length * LETTER
  return html`<circle class="unit" cx="5" cy="9" r="3.7" /><text class="scale" x="15" y="13.5"
      >${unit}</text
    >${
      hollow !== null &&
      html`<circle class="unit hollow" cx="${next}" cy="9" r="3.2" /><text
          class="scale"
          x="${next + 10}"
          y="13.5"
          >${hollow}</text
        >`
    }${labels}`
}

/** Hollow dots: a smaller one, in the colour of the ground, on each. */
const rings = (kind: string, d: string): Html =>
  d === '' ? html`` : html`<path class="${kind}" d="${d}" /><path class="hole ${kind}" d="${d}" />`

/** What each hour holds, for the script that tells it where somebody points. */
const hoursOf = ({ begins, came }: Chart): Html =>
  html` data-from="${begins}" data-hours="${came.join(' ')}"`

/** How many rows of dots there are, and how high each is. The style knows how large a dot is. */
const SIZES = {
  large: { rows: 12, row: 10 },
  small: { rows: 4, row: 10 },
  tiny: { rows: 6, row: 5 },
} as const

/** The errors of 24 hours as dots: docs/specs/004-interface-design/parts.md, "The dots". */
export const dots = (chart: Chart, size: Size, away: number): Html => {
  const { rows, row } = SIZES[size]
  const { came, missed, from, says } = chart
  const now = came.length
  const fullest = Math.max(...came.map((count, hour) => count + Number(missed[hour])))
  const scale = scaleFor(fullest, rows)
  const columns = columnsOf(chart, scale)

  const left = Math.min(Math.max(0, Math.floor((away - from) / HOUR)), now)
  const wasAway = (hour: number): boolean => hour >= left
  const missedWhen = (isAway: boolean) =>
    linesOf(
      columns.missed.map((count, hour) => (wasAway(hour) === isAway ? count : 0)),
      rows,
      columns.came,
    )

  return html`<svg
    class="dots ${size}"
    role="img"
    aria-label="${Wording.text(says)}"
    ${size === 'large' && hoursOf(chart)}
  >
    <svg
      y="${size === 'large' ? 22 : 0}"
      width="100%"
      height="${rows * row}"
      viewBox="-.5 -.5 ${now} ${rows}"
      preserveAspectRatio="none"
    >
      ${left < now && html`<path class="away" d="M${left - 0.5} -.5H${now - 0.5}V${rows}H${left - 0.5}Z" />`}
      <path class="came" d="${linesOf(columns.came, rows, [])}" />
      ${rings('missed', missedWhen(false))}${rings('missed then', missedWhen(true))}
      <path class="foot" d="M-.5 ${rows - 0.5}H${now}" />
      <path class="now" d="M${now - 0.5} -.5V${rows}" /></svg
    >${size === 'large' ? wordsOf(chart, scale) : null}
  </svg>`
}
