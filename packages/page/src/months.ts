import { Wording, type MonthColumn } from '@reflex/handover'
import { html, type Html } from './html.ts'

const HEIGHT = 232
/** What stands over a column, and under it. */
const [HEAD, FOOT] = [22, 24]
const BASE = HEIGHT - FOOT
const WIDTH = 30

/** A band has room for words within it from this height on. */
const ROOM = 24

/** What a column is made of, from the foot up, each over what it leaves free of the next. */
const PARTS = [
  ['row', 'third month in a row', ({ inARow }: MonthColumn) => inARow],
  ['before', 'came before', ({ before }: MonthColumn) => before],
  ['new', 'new', ({ by, isApart }: MonthColumn) => (isApart ? by : 0)],
  ['all', 'all who came', ({ by, isApart }: MonthColumn) => (isApart ? 0 : by)],
] as const

/** A column stands at a share of the width, less the same share of its own, so the last one ends with it. */
const placeOf = (nth: number, all: number) => {
  const share = nth / (all - 1)
  return { x: `${(100 * share).toFixed(2)}%`, shift: `translate(${(-WIDTH * share).toFixed(1)} 0)` }
}

const whole = (height: number): string => height.toFixed(1)

/**
 * The months of a project, with a band from each to the next for those who came again:
 * docs/specs/004-interface-design/parts.md, "The months".
 */
export const months = (chart: readonly MonthColumn[]): Html => {
  const most = Math.max(...chart.map(({ by }) => by), 1)
  const high = (count: number): number => (count / most) * (BASE - HEAD)

  const bands = chart.map(({ again }, nth) => {
    if (again === null) return null
    const [{ x, shift }, height] = [placeOf(nth - 1, chart.length), high(again.count)]
    const middle = `${((100 * (nth - 0.5)) / (chart.length - 1)).toFixed(2)}%`
    const says = height < ROOM ? BASE - height - 7 : BASE - height / 2 + 5
    return html`<rect
        class="again"
        x="${x}"
        y="${whole(BASE - height)}"
        width="${(100 / (chart.length - 1)).toFixed(2)}%"
        height="${whole(height)}"
        transform="${shift}"
      /><text x="${middle}" y="${whole(says)}" text-anchor="middle"
        >${again.share}<tspan class="of"> came back</tspan></text
      >`
  })

  const columns = chart.map((column, nth) => {
    const { name, by, count } = column
    const { x, shift } = placeOf(nth, chart.length)
    const anchor = nth === chart.length - 1 ? 'end' : 'start'
    const at = anchor === 'end' ? '100%' : x
    const turn = anchor === 'end' ? '' : shift
    return html`${PARTS.toReversed().map(([kind, , countOf]) => {
        const height = high(countOf(column))
        return (
          height > 0 &&
          html`<rect
            class="${kind}"
            x="${x}"
            y="${whole(BASE - height)}"
            width="${WIDTH}"
            height="${whole(height)}"
            transform="${shift}"
          />`
        )
      })}<text
        class="top-of"
        x="${at}"
        y="${whole(BASE - high(by) - 7)}"
        text-anchor="${anchor}"
        transform="${turn}"
      >
        ${count}</text
      ><text x="${at}" y="${HEIGHT - 5}" text-anchor="${anchor}" transform="${turn}">${name}</text>`
  })

  const kinds = PARTS.filter(([, , countOf]) => chart.some((column) => countOf(column) > 0))
  const aloud = chart.map(({ says }) => Wording.text(says)).join(' ')
  return html`<figure class="months">
    <svg role="img" aria-label="${aloud}" height="${HEIGHT}">${bands}${columns}</svg>
    ${
      kinds.length > 1 &&
      html`<figcaption>
        ${kinds.map(
          ([kind, says]) =>
            html`<span>
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <rect class="${kind}" width="12" height="12" /></svg
              >${says}
            </span>`,
        )}
      </figcaption>`
    }
  </figure>`
}
