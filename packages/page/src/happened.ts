import {
  Wording,
  type Changed,
  type HappenedEventPage,
  type HappenedEverywherePage,
  type HappenedGroupPage,
  type HappenedPage,
  type HappenedTimingPage,
  type StepTold,
  type TimingTold,
  type Release,
} from '@reflex/handover'
import {
  barOf,
  behind,
  besideOf,
  cameOf,
  groupAt,
  headOf,
  many,
  markedBy,
  nameOf,
  moreOf,
  mostFirst,
  partOf,
  rankOf,
  rowAt,
  rowOf,
  shapeOf,
  unbroken,
  viewsOf,
  whoOf,
  type HeadOfAny,
} from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { endsOf, largeLineOf, lineOf, lineWithGaps, toneOf } from './line.ts'
import { measuredOf } from './measured-short.ts'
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

/** So many problems are named that began on the day of a change. */
const PROBLEMS = 3

const problemsOf = ({ project, problems }: Changed): Html =>
  html`${problems.slice(0, PROBLEMS).map(
    ({ number, says: its }) =>
      html`<li>
        ${iconOf('problem')}<span
          ><a href="/${project}/${number}">Problem ${number}</a> began that day:
          ${Sentence.plain(its)}</span
        >
      </li>`,
  )}${
    problems.length > PROBLEMS &&
    html`<li>
      ${iconOf('problem')}<span
        >${many(problems.length - PROBLEMS)} more problems began that day.</span
      >
    </li>`
  }`

const askOf = (project: string, ask: string | null): Html | false =>
  ask !== null && html`<a class="choice" href="/${project}/${ask}">Find out why</a>`

/** What changed, in one project or in all of them. */
type News = HeadOfAny &
  Pick<HappenedPage, 'changed' | 'days'> &
  Partial<Pick<HappenedPage, 'releases'>>

/** At which project it is, where there is more than one. */
const amongAll = ({ project }: News, one: Changed): string | null =>
  project === null ? one.project : null

const allAbout = ({ span }: News, { project, at }: Changed): string => behind({ project, span }, at)

/** What changed most, as the story that the page opens with. */
const leadOf = (page: News, one: Changed): Html => {
  const { verdict, counts, means, ask } = one
  return html`<article class="lead">
    ${cameOf(verdict, amongAll(page, one))}
    <h2>${says(one)}</h2>
    <div class="tale">
      <p class="huge ${toneOf(verdict)}">${many(counts.now)}</p>
      <div>
        <p class="was">was <b>${many(Number(counts.was))}</b> before</p>
        ${means !== null && html`<p class="means">${means}</p>`}
      </div>
    </div>
    ${largeLineOf(
      { days: one.days, span: page.span, changed: one, releases: one.releases },
      Wording.text(one.began),
    )}
    <ul class="known">
      ${beganOf(one)}${problemsOf(one)}
    </ul>
    <p class="choices">
      ${askOf(one.project, ask)}<a class="later" href="${allAbout(page, one)}">All about it</a>
    </p>
  </article>`
}

/** The version that a change began with, when it was one alone. */
const releaseOf = ({ since, releases }: Changed): readonly Release[] =>
  releases.filter(({ says: name }) =>
    since.some(({ is, text }) => is === 'version' && text === name),
  )

const alsoOf = (page: News, one: Changed): Html =>
  html`<li>
    <a href="${allAbout(page, one)}"
      >${cameOf(one.verdict, amongAll(page, one))}<b class="nm">${says(one)}</b
      ><span class="no">${countsOf(one)}</span
      ><span class="when">${Sentence.plain(one.since)}</span>${lineOf({
        days: one.days,
        span: page.span,
        changed: one,
        releases: releaseOf(one),
      })}</a
    >
  </li>`

export const newsOf = (page: News): Html | null => {
  const { days, span, releases = [] } = page
  const [first, ...others] = page.changed
  if (first === undefined) {
    return largeLineOf({ days, span, releases }, 'Everything together, on each of the last days.')
  }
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
                    <a href="${allAbout(page, one)}">${markedBy(one.verdict)}${says(one)}</a>
                    ${countsOf(one)}${page.project === null && html` at ${Sentence.name(one.project)}`}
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

export const groupsOf = (page: HeadOfAny & Pick<HappenedPage, 'groups'>): Html => {
  const { shown, isAll, named } = mostFirst(page, ROWS)
  return html`<ul class="rows">
      ${shown.map((group) =>
        rowOf(
          {
            ...group,
            name: nameOf(page, group.name),
            after: html`${group.changed.slice(0, SHAPES).map(shapeOf)}${
              group.changed.length > 0 && html`<span class="vh">, changed</span>`
            }${group.means !== null && isAll && html`<small>${group.means}</small>`}`,
          },
          page.span,
          rowAt(page, group.name),
        ),
      )}
    </ul>
    ${named}`
}

const RATED = { good: 'good', 'could be better': 'ink', poor: 'bad' } as const

/** How long it took and how good that is, beside what it was before. */
const timingOf = (page: HappenedPage, one: TimingTold): Html =>
  html`<li>
    <a href="${groupAt(page, one.name)}"
      ><span class="nm">${markedBy(one.verdict)}${one.name}</span
      >${lineWithGaps(one.days) ?? html`<i></i>`}<b class="no">${one.now}</b
      ><span class="turn"
        >${one.rating !== null && html`<span class="${RATED[one.rating]}">${one.rating}</span>`}${
          one.was !== null && one.was !== one.now && html`<span>was ${one.was}</span>`
        }</span
      ></a
    >
  </li>`

const timingsOf = (page: HappenedPage): Html | null =>
  page.timings &&
  partOf(
    'How long it takes',
    html`${
      page.timings.first.length > 0 &&
      html`<p class="rest">Three of four stayed within this.</p>
        <ul class="rows timings">
          ${page.timings.first.map((one) => timingOf(page, one))}
        </ul>`
    }
    ${(
      [
        ['And', page.timings.others],
        ['Too few to tell:', page.timings.few],
        ['Not in these days:', page.timings.silent],
      ] as const
    ).map(
      ([what, names]) =>
        names.length > 0 &&
        html`<p class="rest">
          ${what}
          ${names.map(
            (name, nth) => html`${nth > 0 && ', '}<a href="${groupAt(page, name)}">${name}</a>`,
          )}.
        </p>`,
    )}`,
  )

/** How long one thing takes. */
export const timingPageOf = (page: HappenedTimingPage): Html => {
  const { timing, known, ranges, says: sentence } = page
  const most = Math.max(...ranges.map(({ now }) => now), 1)
  const line = lineWithGaps(timing.days, { says: Wording.text(sentence) })
  return html`${headOf(page, {
      over: timing.verdict && cameOf(timing.verdict),
    })}${line}${line && endsOf(timing.days.length, page.span)}
    <ul class="known">
      ${known.map((one) => html`<li>${iconOf('tally')}<span>${Wording.text(one)}</span></li>`)}
    </ul>
    ${partOf(
      'In which range',
      html`<ol class="rank ranges">
        ${ranges.map(
          ({ name, now }) =>
            html`<li>
              <div>
                <span>${name}</span><b>${many(now)}</b>${barOf(now / most)}<i class="turn"></i>
              </div>
            </li>`,
        )}
      </ol>`,
    )}`
}

/** What stands beside the groups. */
export const restOf = (page: HappenedPage): readonly (Html | null | false)[] => [
  timingsOf(page),
  besideOf(page.beside, page),
  freshOf(page),
  page.most.length > 0 && partOf('What happens most', rankOf(page, page.most)),
  page.wrong.length > 0 && partOf('What goes wrong most', rankOf(page, page.wrong)),
  page.who.length > 0 && partOf('Who did it', whoOf(page.who)),
  measuredOf(page.project, page.measured),
]

/** What stands beside all projects. */
export const restOfAll = (page: HappenedEverywherePage): readonly (Html | null | false)[] => [
  besideOf(page.beside, page),
  page.wrong.length > 0 && partOf('What goes wrong most', rankOf(page, page.wrong)),
  page.who.length > 0 && partOf('Who did it', whoOf(page.who)),
]

/** What happens in all projects, with what changed as its news. */
export const everywherePageOf = (page: HappenedEverywherePage): Html =>
  page.groups.length === 0
    ? headOf(page)
    : html`${headOf(page, { under: viewsOf(page, 'news') })}${newsOf(page)}
        <div class="pair">
          ${partOf('Every project', groupsOf(page))}
          <div>${restOfAll(page)}</div>
        </div>`

/** The page of what happens, with what changed as its news. */
export const newsPageOf = (page: HappenedPage): Html =>
  page.groups.length === 0
    ? html`${headOf(page)}${measuredOf(page.project, page.measured)}`
    : html`${headOf(page, { under: viewsOf(page, 'news') })}${newsOf(page)}
        <div class="pair">
          ${partOf('What happens here', groupsOf(page))}
          <div>${restOf(page)}</div>
        </div>`

/** All that is known of one event. */
export const eventPageOf = (page: HappenedEventPage): Html => {
  const { project, timing, changed, days, span, releases, swing, words, ask, who, beside } = page
  const heard = [
    timing !== null &&
      html`<li>
        ${iconOf('tally')}<span
          >It is a range of <a href="${groupAt(page, timing)}">${timing}</a>.</span
        >
      </li>`,
    changed && html`${beganOf(changed)}${problemsOf(changed)}`,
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

/** What is done one after the other, with how many went on. */
const stepsOf = (page: HappenedGroupPage, steps: readonly StepTold[]): Html =>
  html`<ol class="rank steps">
    ${steps.map(({ name, at, now, ofFirst, wentOn, verdict }) => {
      const its = html`<span>${markedBy(verdict)}${name}</span><b>${many(now)}</b
        ><span class="turn">${wentOn}</span>${barOf(ofFirst)}`
      return html`<li>
        ${at === null ? html`<div>${its}</div>` : html`<a href="${behind(page, at)}">${its}</a>`}
      </li>`
    })}
  </ol>`

/** All that happened in one group. */
export const groupPageOf = (page: HappenedGroupPage): Html => {
  const { group, holds, steps, more, silent, span, releases } = page
  return html`${headOf(page)}${largeLineOf(
    { days: group.days, span, releases },
    `${group.name} in the last days.`,
  )}
  ${steps !== null && partOf('Step by step', stepsOf(page, steps))}
  ${
    steps === null &&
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
