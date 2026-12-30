import type { Release, Verdict } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { toneOf } from './line.ts'
import { shortOf } from './to-the-letter.ts'

/** How often something came in each of the last hours, days or weeks. */
export type Columns = {
  readonly each: readonly number[]
  /** The same hours of the day before, or null where nothing stands beside each. */
  readonly before?: readonly number[] | null
  /** How many the longest beside it has, so that the same hour is above the same hour. */
  readonly places?: number
  /** So many of the last ones are what the page is about. The others are quieter. */
  readonly span: number
  /** What came of it and since when, for something that is told. */
  readonly story?: { readonly verdict: Verdict; readonly beganAgo: number } | null
  /** Where a version came out. */
  readonly releases?: readonly Release[]
}

/** With fewer than these a sentence says more than a chart. */
const FEWEST = 4

/** How wide a column is within the place of one, and how low one is that is hardly anything. */
const PLACE = 10
const LOWEST = 3

/** Where the large ones stand within their picture: the versions above them, and the hours below. */
const [HEAD, HEIGHT, FOOT] = [44, 150, 26]

/** The narrowest place for the large ones, how wide a letter of a version is, and what is free between two. */
const NARROWEST = 320
const LETTER = 7.8
const FREE = 10

const heightOf = (count: number, most: number): number =>
  count === 0 ? 0 : Math.max(LOWEST, Math.round((100 * count) / most))

/** The largest of them and of those beside them, by which all are drawn. */
const mostOf = ({ each, before }: Columns): number => Math.max(...each, ...(before ?? []), 1)

const drawn = (columns: Columns): Html => {
  const { each, before = null, span, story } = columns
  const [all, most] = [each.length, mostOf(columns)]
  /** Each goes on from the one before it, which takes less than to say where it is. */
  const path = (from: number, to: number): string =>
    `M${from * PLACE + PLACE / 2} 100${each
      .slice(from, to)
      .map((count) => heightOf(count, most))
      .map((height) => (height === 0 ? `m${PLACE} 0` : `v-${height}m${PLACE} ${height}`))
      .join('')}`
  // Hours are all of one day, and of days those before the ones that the page is about are quieter.
  const about = before === null && span > 1 ? Math.max(0, all - span) : 0
  const turns = story ? Math.max(about, all - 1 - story.beganAgo) : all
  return html`${about > 0 && html`<path class="old" d="${path(0, about)}" />`}<path
      d="${path(about, turns)}"
    />${story && html`<path class="${toneOf(story.verdict)}" d="${path(turns, all)}" />`}${
      before !== null &&
      html`<path
        class="before"
        d="${before.map((count, nth) => `${nth === 0 ? 'M' : 'L'}${nth * PLACE} ${100 - heightOf(count, most)}h${PLACE}`).join('')}"
      />`
    }<path class="floor" d="M0 100H${all * PLACE}" />`
}

/** Those of a young project begin further on, where its first hour is among those of the others. */
const boxOf = ({ each, places = each.length }: Columns): string =>
  `${(each.length - places) * PLACE} 0 ${places * PLACE} 100`

/** Beside a name, where they say nothing that the numbers do not. Null of too few. */
export const smallColumns = (columns: Columns): Html | null =>
  columns.each.length < FEWEST
    ? null
    : html`<svg
        class="cols"
        viewBox="${boxOf(columns)}"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        ${drawn(columns)}
      </svg>`

/** The versions whose names have room, for a busy project has more than anybody could read. */
const withRoom = ({ each, story, releases = [] }: Columns): readonly Release[] => {
  const wide = NARROWEST / each.length
  const isOfStory = ({ ago }: Release): number =>
    Number([0, 1].includes(ago - Number(story?.beganAgo)))
  return releases
    .toSorted((one, other) => isOfStory(other) - isOfStory(one) || one.ago - other.ago)
    .reduce<readonly Release[]>((kept, one) => {
      const isFree = kept.every((other) => {
        const letters = (shortOf(one.says).length + shortOf(other.says).length) / 2
        return Math.abs(one.ago - other.ago) * wide >= letters * LETTER + FREE
      })
      return isFree ? [...kept, one] : kept
    }, [])
}

/** From which side a word at this place is written, so that it stays within the picture. */
const anchorOf = (place: number): string => (place < 8 ? 'start' : place > 92 ? 'end' : 'middle')

/** What the hours or days below them are called. */
export type Ends = { readonly ends: readonly [from: string, to: string] }

/** The same large, with the versions by name and the highest by its number: parts.md, "Columns". Null of too few. */
export const largeColumns = (columns: Columns & Ends, says: string): Html | null => {
  const { each, before = null, ends } = columns
  if (each.length < FEWEST) return null

  const [releases, most] = [withRoom(columns), Math.max(...each)]
  const placeOf = (nth: number): number => Math.round((1000 * (nth + 0.5)) / each.length) / 10
  const highest = each.indexOf(most)
  const top = HEAD + HEIGHT - (HEIGHT * heightOf(most, mostOf(columns))) / 100
  const all = HEAD + HEIGHT + FOOT
  return html`<div class="chart-of">
    <svg class="cols large" height="${all}" role="img" aria-label="${says}">
      <svg y="${HEAD}" height="${HEIGHT}" viewBox="${boxOf(columns)}" preserveAspectRatio="none">
        ${drawn({ ...columns })}
      </svg>
      ${releases.map(({ ago, says: name }) => {
        const place = placeOf(each.length - 1 - ago)
        return html`<line x1="${place}%" x2="${place}%" y1="20" y2="${HEAD + HEIGHT}" /><g class="v"
            ><text class="scale" x="${place}%" y="13" text-anchor="${anchorOf(place)}"
              >${shortOf(name)}</text
            ></g
          >`
      })}
      ${most > 0 && html`<g class="top"><text class="scale" x="${placeOf(highest)}%" y="${Math.round(top) - 6}" text-anchor="${anchorOf(placeOf(highest))}">${most.toLocaleString('en-GB')}</text></g>`}
      <text class="scale" y="${all - 5}">${ends[0]}</text>
      <text class="scale" x="100%" y="${all - 5}" text-anchor="end">${ends[1]}</text>
    </svg>
    ${before !== null && html`<p class="was-then"><i></i>The same hours of the day before</p>`}
  </div>`
}
