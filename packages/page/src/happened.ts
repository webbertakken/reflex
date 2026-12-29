import {
  Wording,
  type Changed,
  type HappenedEventPage,
  type HappenedGroupPage,
  type HappenedPage,
  type Release,
} from '@reflex/handover'
import {
  behind,
  cameOf,
  groupAt,
  headOf,
  many,
  markedBy,
  moreOf,
  partOf,
  rankOf,
  rowOf,
  shapeOf,
  unbroken,
  whoOf,
} from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { largeLineOf, lineOf, toneOf } from './line.ts'
import { Sentence } from './sentence.ts'

/** So many changes stand beside the first one with a line, and the others are behind a press. */
const BESIDE = 5

/** So many are behind that press, and so many shapes stand beside a group. */
const FOLDED = 12
const SHAPES = 5

/** So many groups have a row of their own. */
const ROWS = 14

const says = (one: Changed): string => unbroken(Wording.text(one.says))

const countsOf = ({ counts }: Changed): Html =>
  html`<b>${many(counts.now)}</b> was ${many(Number(counts.was))}`

const beganOf = (one: Changed): Html =>
  html`<li>${iconOf('versions')}<span>${Sentence.plain(one.began)}</span></li>`

const askOf = (project: string, ask: string | null): Html | false =>
  ask !== null && html`<a class="choice" href="/${project}/${ask}">Find out why</a>`

/** What changed most, as the story that the page opens with. */
const leadOf = (page: HappenedPage, one: Changed): Html => {
  const { verdict, counts, means, at, ask } = one
  return html`<article class="lead">
    ${cameOf(verdict)}
    <h2>${says(one)}</h2>
    <div class="tale">
      <p class="huge ${toneOf(verdict)}">${many(counts.now)}</p>
      <div>
        <p class="was">was <b>${many(Number(counts.was))}</b> before</p>
        ${means !== null && html`<p class="means">${means}</p>`}
      </div>
    </div>
    ${largeLineOf(
      { days: one.days, span: page.span, changed: one, releases: page.releases },
      Wording.text(one.began),
    )}
    <ul class="known">
      ${beganOf(one)}
    </ul>
    <p class="choices">
      ${askOf(page.project, ask)}<a class="later" href="${behind(page, at)}">All about it</a>
    </p>
  </article>`
}

/** The version that a change began with, when it was one alone. */
const releaseOf = ({ since }: Changed, releases: readonly Release[]): readonly Release[] =>
  releases.filter(({ says: name }) =>
    since.some(({ is, text }) => is === 'version' && text === name),
  )

const alsoOf = (page: HappenedPage, one: Changed): Html =>
  html`<li>
    <a href="${behind(page, one.at)}"
      >${cameOf(one.verdict)}<b class="nm">${says(one)}</b><span class="no">${countsOf(one)}</span
      ><span class="when">${Sentence.plain(one.since)}</span>${lineOf({
        days: one.days,
        span: page.span,
        changed: one,
        releases: releaseOf(one, page.releases),
      })}</a
    >
  </li>`

const newsOf = (page: HappenedPage): Html | false => {
  const [first, ...others] = page.changed
  if (first === undefined) return false
  const [shown, folded] = [others.slice(0, BESIDE), others.slice(BESIDE)]
  return html`<div class="news">
    ${leadOf(page, first)}
    ${
      shown.length > 0 &&
      html`<div>
        <ul class="also">
          ${shown.map((one) => alsoOf(page, one))}
        </ul>
        ${
          folded.length > 0 &&
          html`<details class="fold">
            <summary>${many(folded.length)} more changed</summary>
            <ul>
              ${folded.slice(0, FOLDED).map(
                (one) =>
                  html`<li>
                    <a href="${behind(page, one.at)}">${markedBy(one.verdict)}${says(one)}</a>
                    ${countsOf(one)}
                  </li>`,
              )}
            </ul>
            ${folded.length > FOLDED && html`<p class="rest">${many(folded.length - FOLDED)} others changed as well.</p>`}
          </details>`
        }
      </div>`
    }
  </div>`
}

const freshOf = (page: HappenedPage): Html | null =>
  page.fresh &&
  partOf(
    'What is new',
    html`<details class="fold">
      <summary>${Wording.text(page.fresh.says)}</summary>
      ${rankOf(page, page.fresh.events)}${moreOf(page.fresh.more)}
    </details>`,
  )

/** The groups that have a row, and those that are only named, which are such as nothing changed in. */
const shownOf = ({ groups }: HappenedPage) => {
  if (groups.length <= ROWS) return { shown: groups, named: [] }
  const inOrder = groups.toSorted((one, other) => other.changed.length - one.changed.length)
  return { shown: inOrder.slice(0, ROWS), named: inOrder.slice(ROWS) }
}

const groupsOf = (page: HappenedPage): Html => {
  const { shown, named } = shownOf(page)
  return html`<ul class="rows">
      ${shown.map((group) =>
        rowOf(
          {
            ...group,
            after: html`${group.changed.slice(0, SHAPES).map(shapeOf)}${
              group.changed.length > 0 && html`<span class="vh">, changed</span>`
            }${group.means !== null && named.length === 0 && html`<small>${group.means}</small>`}`,
          },
          page.span,
          groupAt(page, group.name),
        ),
      )}
    </ul>
    ${
      named.length > 0 &&
      html`<p class="rest">
        And ${many(named.length)} more:
        ${named.map((group, nth) => html`${nth > 0 && ', '}<a href="${groupAt(page, group.name)}">${group.name}</a>`)}.
      </p>`
    }`
}

/** The page of what happens, with what changed as its news. */
export const newsPageOf = (page: HappenedPage): Html => {
  const { groups, most, wrong, who } = page
  if (groups.length === 0) return headOf(page)
  return html`${headOf(page)}${newsOf(page)}
    <div class="pair">
      ${partOf('What happens here', groupsOf(page))}
      <div>
        ${freshOf(page)}${most.length > 0 && partOf('What happens most', rankOf(page, most))}
        ${wrong.length > 0 && partOf('What goes wrong most', rankOf(page, wrong))}
        ${who.length > 0 && partOf('Who did it', whoOf(who))}
      </div>
    </div>`
}

/** All that is known of one event. */
export const eventPageOf = (page: HappenedEventPage): Html => {
  const { project, changed, days, span, releases, swing, words, ask, who, beside } = page
  const heard = [
    changed && beganOf(changed),
    swing && html`<li>${iconOf('tally')}<span>${Wording.text(swing)}</span></li>`,
  ]
  return html`${headOf(page, {
      over: changed && cameOf(changed.verdict),
      under: html`<p class="its-words">${words.map((word) => html`<code>${word}</code>`)}</p>`,
    })}${largeLineOf({ days, span, changed, releases }, swing ? Wording.text(swing) : 'Since yesterday.')}
    <ul class="known">
      ${heard}
    </ul>
    ${ask !== null && html`<p class="choices">${askOf(project, ask)}</p>`}
    <div class="pair">
      ${beside.map(({ group, holds, more }) =>
        partOf(
          group,
          html`${rankOf(page, holds)}${moreOf(more)}
            <p class="rest"><a href="${groupAt(page, group)}">All of ${group}</a></p>`,
        ),
      )}
      ${who.length > 0 && partOf('Who did it', whoOf(who))}
    </div>`
}

/** All that happened in one group. */
export const groupPageOf = (page: HappenedGroupPage): Html => {
  const { group, holds, more, silent, span, releases } = page
  return html`${headOf(page)}${largeLineOf(
    { days: group.days, span, releases },
    `${group.name} in the last days.`,
  )}
  ${
    holds.length > 0 &&
    partOf(
      'What is in it',
      html`<ul class="rows two">
        ${holds.map((one) =>
          rowOf(
            { ...one, before: markedBy(one.verdict) },
            span,
            one.at === null ? null : behind(page, one.at),
          ),
        )}
      </ul>`,
    )
  }
  ${moreOf(more)}${moreOf(silent)}`
}
