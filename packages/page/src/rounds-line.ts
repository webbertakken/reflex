import type { RoundsLine } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** How wide the place of a line is counted, whatever it is on a screen. */
const WIDTH = 1000

/** The place above the line, where the commit stands, and the line itself. */
const [HEAD, HEIGHT] = [22, 200]

/** From so many rounds on their dots are smaller. */
const CROWDED = 60

/** Free above the highest and below the lowest, as a share. */
const [ABOVE, BELOW] = [1.05, 0.8]

/** The budget is never at the top, so that there is room for what is over it. */
const [OVER, OVER_IN_TIMES] = [1.35, 1.2]

/** How far down something is, where a hundred is the foot. */
const downOf = ({ dots, budgets, isInTimes }: RoundsLine): ((value: number) => number) => {
  const values = dots.map(({ value }) => value)
  const allowed = budgets.map(({ value }) => value)
  if (!isInTimes) {
    const top = Math.max(0, ...values, ...allowed.map((one) => one * OVER)) * ABOVE
    const low = Math.min(0, ...values)
    return (value) => Math.round((100 * (top - value)) / (top - low || 1))
  }
  // Nothing is so many times nought, so that stands at the foot.
  const low = Math.min(...[...values, ...allowed].filter((one) => one > 0)) * BELOW
  const top = Math.max(...values, ...allowed.map((one) => one * OVER_IN_TIMES)) * ABOVE
  return (value) =>
    value <= 0 ? 100 : Math.round(100 - (100 * Math.log(value / low)) / Math.log(top / low))
}

/** What a dot may be, and its class: the last ones lie on top. */
const CLASSES = {
  'somewhere under': 'under',
  'somewhere over': 'under',
  within: 'in',
  over: 'over',
  apart: 'apart',
} as const satisfies Record<RoundsLine['dots'][number]['stands'], string>

const STANDS = ['somewhere under', 'somewhere over', 'within', 'over', 'apart'] as const

/** Its dots, with no line from one to the next: between two rounds nobody measured. */
const drawn = (line: RoundsLine): Html => {
  const { dots, middles, budgets, began } = line
  const [down, step] = [downOf(line), WIDTH / dots.length]
  const across = (at: number): number => Math.round((at + 0.5) * step)
  const edge = (at: number): number => Math.round(at * step)
  const level = (levels: RoundsLine['middles']): string =>
    levels.map(({ from, to, value }) => `M${edge(from)} ${down(value)}H${edge(to + 1)}`).join('')

  return html`${budgets.length > 0 && html`<path class="budget" d="${level(budgets)}" />`}${
      began !== null && html`<path class="began" d="M${edge(began.at)} 0V100" />`
    }<path class="middle" d="${level(middles)}" />${STANDS.map((stands) => {
      const those = dots.flatMap((dot, at) =>
        dot.stands === stands ? [`M${across(at)} ${down(dot.value)}h0`] : [],
      )
      if (those.length === 0) return null
      const path = those.join('')
      return html`<path class="${CLASSES[stands]}" d="${path}" />${
          stands === 'apart' && html`<path class="hole" d="${path}" />`
        }`
    })}`
}

/** Whether there is a line of rounds in it, for no page may forget the style of one. */
export const hasRounds = (within: Html): boolean => within.html.includes('class="rounds')

/** The line beside words that say the same. */
export const roundsOf = (line: RoundsLine): Html =>
  html`<svg class="rounds" viewBox="0 0 ${WIDTH} 100" preserveAspectRatio="none" aria-hidden="true">
    ${drawn(line)}
  </svg>`

/** Why the upward scale is another one, where it is. */
const inTimes = ({ isInTimes }: RoundsLine): Html | false =>
  isInTimes &&
  html`<p class="rest">Upwards it counts in times, so that the highest and the lowest both fit.</p>`

/** The same large, with its budget, the commit where it began and what each dot means. */
export const largeRoundsOf = (line: RoundsLine): Html => {
  const { dots, budgets, budget, began, ends, says } = line
  const last = budgets.at(-1)
  const at = budget && last ? HEAD + (HEIGHT * downOf(line)(last.value)) / 100 : 0
  const place = began === null ? 0 : Math.round((1000 * began.at) / dots.length) / 10
  return html`<div class="rounds-of${budget === null && ' free'}">
    ${
      budget !== null &&
      html`<svg class="its-budget" height="${HEAD + HEIGHT}" aria-hidden="true">
        <text class="scale" y="${Math.round(at) - 3}">${budget[0]}</text>
        <text class="scale" y="${Math.round(at) + 14}">${budget[1]}</text>
      </svg>`
    }
    <svg class="large" height="${HEAD + HEIGHT}" role="img" aria-label="${says}">
      ${
        began !== null &&
        html`<text
          class="scale"
          x="${place}%"
          y="14"
          text-anchor="${place < 10 ? 'start' : place > 90 ? 'end' : 'middle'}"
          >${began.commit}</text
        >`
      }
      <svg
        class="rounds${dots.length > CROWDED && ' crowded'}"
        y="${HEAD}"
        height="${HEIGHT}"
        viewBox="0 0 ${WIDTH} 100"
        preserveAspectRatio="none"
      >
        ${drawn(line)}
      </svg>
    </svg>
    <p class="ends">
      <span class="scale">${ends[0]}</span
      ><span class="key"
        >${STANDS.toReversed()
          .filter((stands) => dots.some((dot) => dot.stands === stands))
          .map(
            (stands) =>
              html`<span
                ><i class="${CLASSES[stands]}"></i
                >${stands === 'apart' ? 'not pushed' : stands}</span
              >`,
          )}<span><i class="middle"></i>middle</span></span
      ><span class="scale">${ends[1]}</span>
    </p>
    ${inTimes(line)}
  </div>`
}
