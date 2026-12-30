import type { RoundsLine } from '@reflex/handover'
import { html, type Html } from './html.ts'

/** How wide the place of a line is counted, whatever it is on a screen. */
const WIDTH = 1000

/** The place above the line, where it says since when, and the line itself. */
const [HEAD, HEIGHT, LOW] = [22, 200, 130]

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

/** What a kind of dot is called for whoever sees it for the first time. */
const SAYS = {
  over: 'over its budget',
  within: 'within it',
  'somewhere under': 'less than that, and nobody knows how much',
  'somewhere over': 'more than that, and nobody knows how much',
  apart: 'not pushed',
} as const satisfies Record<RoundsLine['dots'][number]['stands'], string>

const [WITHOUT, MIDDLE] = ['a round', 'the middle of them']

/** One word for all that is within its budget, told as a number or not. */
const keyOf = ({ dots, budgets }: RoundsLine): Html => {
  const allowed = budgets.at(-1)?.value
  const says = STANDS.toReversed().flatMap((stands) => {
    const those = dots.filter((dot) => dot.stands === stands)
    if (those.length === 0) return []
    if (allowed === undefined) return [{ stands, says: stands === 'apart' ? SAYS.apart : WITHOUT }]
    const isWithin = stands === 'somewhere under' && those.every(({ value }) => value <= allowed)
    return [{ stands, says: isWithin ? SAYS.within : SAYS[stands] }]
  })
  const each = says.filter((one, nth) => says.findIndex((other) => other.says === one.says) === nth)
  return html`<span class="key"
    >${each.map((one) => html`<span><i class="${CLASSES[one.stands]}"></i>${one.says}</span>`)}<span
      ><i class="middle"></i>${MIDDLE}</span
    ></span
  >`
}

/** With its budget at the left, when it began above it, and when its first and last round were below. */
const withBudget = (line: RoundsLine, height: number, key: Html | null): Html => {
  const { dots, budgets, budget, began, ends, says } = line
  const last = budgets.at(-1)
  const at = budget && last ? HEAD + (height * downOf(line)(last.value)) / 100 : 0
  const place = began === null ? 0 : Math.round((1000 * began.at) / dots.length) / 10
  return html`<div class="rounds-of${budget === null && ' free'}">
    ${
      budget !== null &&
      html`<svg class="its-budget" height="${HEAD + height}" aria-hidden="true">
        <text class="scale" y="${Math.round(at) - 3}">${budget[0]}</text>
        <text class="scale" y="${Math.round(at) + 14}">${budget[1]}</text>
      </svg>`
    }
    <svg class="large" height="${HEAD + height}" role="img" aria-label="${says}">
      ${
        began !== null &&
        html`<text
          class="scale"
          x="${place}%"
          y="14"
          text-anchor="${place < 10 ? 'start' : place > 90 ? 'end' : 'middle'}"
          >${began.since}</text
        >`
      }
      <svg
        class="rounds${dots.length > CROWDED && ' crowded'}"
        y="${HEAD}"
        height="${height}"
        viewBox="0 0 ${WIDTH} 100"
        preserveAspectRatio="none"
      >
        ${drawn(line)}
      </svg>
    </svg>
    <p class="ends">
      <span class="scale">${ends[0]}</span>${key}<span class="scale">${ends[1]}</span>
    </p>
    ${inTimes(line)}
  </div>`
}

/** The same large, with its budget, when it began and what each dot means. */
export const largeRoundsOf = (line: RoundsLine): Html => withBudget(line, HEIGHT, keyOf(line))

/** The same lower, beneath one that says what each dot means. */
export const lowRoundsOf = (line: RoundsLine): Html => withBudget(line, LOW, null)
