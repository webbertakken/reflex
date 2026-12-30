import {
  Wording,
  type Changed,
  type Story,
  type HappenedEventPage,
  type HappenedEverywherePage,
  type HappenedGroupPage,
  type HappenedPage,
  type HappenedTimingPage,
  type StepTold,
  type TimingTold,
} from '@reflex/handover'
import { largeColumns, smallColumns } from './columns.ts'
import { answersOf } from './group-answers.ts'
import {
  barOf,
  behind,
  errorsOf,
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
import { endsOf, lineWithGaps, toneOf } from './line.ts'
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
  html`<b>${many(counts.now)}</b>${counts.was !== null && html` was ${many(counts.was)}`}`

const beganOf = (one: Changed): Html | false =>
  one.began.length > 0 &&
  html`<li>${iconOf('versions')}<span>${Sentence.plain(one.began)}</span></li>`

/** So many problems are named that began on the day of a change. */
const PROBLEMS = 3

const problemsOf = ({ project, problems }: Changed): Html =>
  html`${problems.slice(0, PROBLEMS).map(
    ({ number, says: its }) =>
      html`<li>
        ${iconOf('problem')}<span
          ><a href="/${project}/${number}">Problem ${number}</a> began then:
          ${Sentence.plain(its)}</span
        >
      </li>`,
  )}${
    problems.length > PROBLEMS &&
    html`<li>
      ${iconOf('problem')}<span>${many(problems.length - PROBLEMS)} more problems began then.</span>
    </li>`
  }`

const askOf = (project: string, ask: string | null): Html | false =>
  ask !== null && html`<a class="choice" href="/${project}/${ask}">Find out why</a>`

/** At which project it is, where there is more than one. */
const amongAll = ({ project }: HeadOfAny, one: Story): string | null =>
  project === null ? one.project : null

const allAbout = ({ span }: HeadOfAny, { project, at }: Changed): string =>
  behind({ project, span }, at)

/** What a page opens with, whose first sentence tells it: how it went, and where somebody presses to know why. */
const leadOf = (page: HeadOfAny, one: Story, others: readonly Story[]): Html => {
  const { verdict, counts, means, ask, each, before, releases } = one
  return html`<div class="news">
    <article class="lead">
      ${
        page.project === null &&
        html`${cameOf(one, one.project)}
          <h2>${says(one)}</h2>`
      }${
        counts.was !== null &&
        html`<div class="tale">
          <p class="huge ${toneOf(verdict)}">${many(counts.now)}</p>
          <p class="was">was <b>${many(counts.was)}</b> before</p>
        </div>`
      }
      ${largeColumns(
        { each, before, span: page.span, story: one, releases, ends: page.ends },
        `${says(one)} ${Wording.text(one.began)}`,
      )}
    </article>
    <div>
      <ul class="known">
        ${means !== null && html`<li>${iconOf('tally')}<span>${means}</span></li>`}${beganOf(one)}${problemsOf(one)}
      </ul>
      <p class="choices">
        ${askOf(one.project, ask)}<a class="later" href="${allAbout(page, one)}">All about it</a>
      </p>
      ${alsoTold(page, others)}
    </div>
  </div>`
}

/** The same where nothing went worse or better: how much there was of what the project is there for. */
const vitalOf = (page: HappenedPage): Html | null =>
  page.vital &&
  html`<div class="news">
    ${largeColumns(
      { ...page.vital, span: page.span, releases: page.releases, ends: page.ends },
      Wording.text(page.vital.says),
    )}${alsoTold(page, page.also)}
  </div>`

const alsoOf = (page: HeadOfAny, one: Story): Html =>
  html`<li>
    <a href="${allAbout(page, one)}"
      >${cameOf(one, amongAll(page, one))}<b class="nm">${says(one)}</b
      ><span class="no"
        >${
          one.came === 'changed'
            ? html`${countsOf(one)}, ${Sentence.plain(one.since)}`
            : Sentence.plain(one.began)
        }</span
      >${smallColumns({ ...one, before: null, span: page.span, story: one })}</a
    >
  </li>`

/** What else there is to tell, of which the first few are seen at once. */
export const alsoTold = (page: HeadOfAny, stories: readonly Story[]): Html | false => {
  const [shown, folded] = [stories.slice(0, BESIDE), stories.slice(BESIDE)]
  return (
    shown.length > 0 &&
    html`<div>
      <ul class="also">
        ${shown.map((one) => alsoOf(page, one))}
      </ul>
      ${
        folded.length > 0 &&
        html`<details class="fold">
          <summary>${many(folded.length)} more</summary>
          <ul>
            ${folded.slice(0, FOLDED).map(
              (one) =>
                html`<li>
                  <a href="${allAbout(page, one)}">${markedBy(one.verdict)}${says(one)}</a>
                  ${countsOf(one)}${page.project === null && html` at ${Sentence.name(one.project)}`}
                </li>`,
            )}
          </ul>
          ${folded.length > FOLDED && html`<p class="rest">${many(folded.length - FOLDED)} others as well.</p>`}
        </details>`
      }
    </div>`
  )
}

/** What there is to tell of one project. */
const newsOf = (page: HappenedPage): Html | null =>
  page.lead === null ? vitalOf(page) : leadOf(page, page.lead, page.also)

/** The same of all of them, in which what changed most stands first. */
const newsOfAll = (page: HappenedEverywherePage): Html | null => {
  const [first, ...others] = page.changed.map((one): Story => ({ ...one, came: 'changed' }))
  return first === undefined
    ? largeColumns({ each: page.each, span: page.span, ends: page.ends }, 'Everything together.')
    : leadOf(page, first, others)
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

const RATED = {
  good: ['good', 'better'],
  'could be better': ['fair', 'fair'],
  poor: ['bad', 'worse'],
} as const

/** How good it is by a word behind its shape. */
export const ratedOf = (rating: TimingTold['rating']): Html | false => {
  if (rating === null) return false
  const [tone, shape] = RATED[rating]
  return html`<span class="rated ${tone}"><i class="shape ${shape}"></i>${rating}</span>`
}

/** How long it took and how good that is, beside what it was before. */
const timingOf = (page: HappenedPage, one: TimingTold): Html =>
  html`<li>
    <a href="${groupAt(page, one.name)}"
      ><span class="nm">${one.name}</span><b>${one.now}</b>${ratedOf(one.rating)}<span class="turn"
        >${markedBy(one.verdict)}${one.was !== null && one.was !== one.now && html`was ${one.was}`}</span
      ></a
    >
  </li>`

const linksOf = (page: HappenedPage, names: readonly string[]): readonly Html[] =>
  names.map((name, nth) => html`${nth > 0 && ', '}<a href="${groupAt(page, name)}">${name}</a>`)

const timingsOf = (page: HappenedPage): Html | null => {
  if (page.timings === null) return null
  const { first, others, few, silent } = page.timings
  const untold = [
    ['As well', others],
    ['Too few to tell', few],
    ['Not in these days', silent],
  ] as const
  const untoldCount = others.length + few.length + silent.length
  return partOf(
    'How long it takes',
    html`${
      first.length > 0
        ? html`<ul class="timings">
              ${first.map((one) => timingOf(page, one))}
            </ul>
            <p class="rest">Three of four took at most this.</p>`
        : html`<p>Nothing came often enough to tell.</p>`
    }${
      untoldCount > 0 &&
      html`<details class="fold">
        <summary>
          ${many(untoldCount)}
          ${first.length > 0 ? 'more' : untoldCount === 1 ? 'is timed' : 'are timed'}
        </summary>
        ${untold.map(
          ([what, names]) => names.length > 0 && html`<p>${what}: ${linksOf(page, names)}.</p>`,
        )}
      </details>`
    }`,
  )
}

/** How long one thing takes. */
export const timingPageOf = (page: HappenedTimingPage): Html => {
  const { timing, known, ranges, says: sentence } = page
  const most = Math.max(...ranges.map(({ now }) => now), 1)
  const line = lineWithGaps(timing.days, Wording.text(sentence))
  return html`${headOf(page, {
      over: timing.verdict && cameOf({ verdict: timing.verdict }),
    })}${line}${line && endsOf(page.ends)}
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

/** What else is told of these days. */
export const restOf = (page: HappenedPage): readonly (Html | null | false)[] => [
  timingsOf(page),
  page.wrong.length > 0 && partOf('What else went wrong', rankOf(page, page.wrong)),
  page.errors && errorsOf(page.errors, page.errors.often, page),
  freshOf(page),
  measuredOf(page.project, page.measured),
]

/** What stands beside all projects. */
export const restOfAll = (page: HappenedEverywherePage): readonly (Html | null | false)[] => [
  errorsOf(page.errors, null, page),
  page.wrong.length > 0 && partOf('What goes wrong most', rankOf(page, page.wrong)),
  page.who.length > 0 && partOf('Who did it', whoOf(page.who)),
]

/** What happens in all projects, with what changed as its news. */
export const everywherePageOf = (page: HappenedEverywherePage): Html =>
  page.groups.length === 0
    ? headOf(page)
    : html`${headOf(page, { under: viewsOf(page, 'news') })}${newsOfAll(page)}
        <div class="pair">
          ${partOf('Every project', groupsOf(page))}
          <div>${restOfAll(page)}</div>
        </div>`

/** The page of what happens, with what changed as its news. */
export const newsPageOf = (page: HappenedPage): Html =>
  page.groups.length === 0
    ? html`${headOf(page)}${measuredOf(page.project, page.measured)}`
    : html`${headOf(page, {
          over: page.lead && cameOf(page.lead),
          under: viewsOf(page, 'news'),
        })}${newsOf(page)}
        ${answersOf(page)}
        <div class="others">${restOf(page)}</div>`

/** All that is known of one event. */
export const eventPageOf = (page: HappenedEventPage): Html => {
  const {
    project,
    timing,
    changed,
    each,
    before,
    span,
    ends,
    releases,
    swing,
    words,
    ask,
    who,
    beside,
  } = page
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
      over: changed && cameOf(changed),
      under: html`<p class="its-words">${words.map((word) => html`<code>${word}</code>`)}</p>`,
    })}${largeColumns({ each, before, span, story: changed, releases, ends }, swing ? Wording.text(swing) : 'How often it came.')}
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
  const { group, holds, steps, more, silent, span, ends, releases } = page
  return html`${headOf(page)}${largeColumns({ each: group.each, span, releases, ends }, `${group.name}, over time.`)}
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
