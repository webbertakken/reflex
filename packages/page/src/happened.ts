import {
  capital,
  Wording,
  type Changed,
  type Story,
  type HappenedEventPage,
  type HappenedGroupPage,
  type HappenedPage,
  type HappenedTimingPage,
  type StepTold,
  type SharesTold,
  type TimingTold,
} from '@reflex/handover'
import { awaitedOf } from './awaited.ts'
import { largeColumns, smallColumns } from './columns.ts'
import { errorsOf } from './errors-came.ts'
import { answersOf } from './group-answers.ts'
import {
  allAbout,
  aloneOf,
  barOf,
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
  unbroken,
  viewsOf,
  whoOf,
  type HeadOfAny,
} from './happened-parts.ts'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { endsOf, lineWithGaps, toneOf } from './line.ts'
import { measuredOf } from './measured-short.ts'
import { rankingOf } from './ranking.ts'
import { Sentence } from './sentence.ts'

/** So many changes stand beside the first one with a line, and the others are behind a press. */
const BESIDE = 5

/** So many are behind that press. */
const FOLDED = 12

const says = (one: Changed): string => unbroken(Wording.text(one.says))

/** Both counts and since when, of the hours that are known of both where those are not all, or how else it stands. */
const standsOf = ({ beside, since, brief }: Story): Html => {
  if (beside === null) return Sentence.plain(brief)
  const both = html`<b>${many(beside.now)}</b> was ${many(beside.was)}`
  return html`${both}, ${beside.since === null ? Sentence.plain(since) : beside.since}`
}

const beganOf = (one: Changed): Html | false =>
  one.began.length > 0 &&
  html`<li>${iconOf('versions')}<span>${Sentence.plain(one.began)}</span></li>`

/** The same without how it stands beside the time before, where the top of a page says that. */
const whenOf = ({ when }: Story): Html | false =>
  when.length > 0 && html`<li>${iconOf('versions')}<span>${Sentence.plain(when)}</span></li>`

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

/** What a page opens with, whose first sentence tells it: how it went, and where somebody presses to know why. */
const leadOf = (page: HappenedPage, one: Story): Html => {
  const { verdict, counts, means, ask, each, before, releases } = one
  return html`<div class="news">
    <article class="lead">
      ${one.isWrong && html`<h2>What went wrong</h2>`}${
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
      <ul class="known">
        ${means !== null && html`<li>${iconOf('tally')}<span>${means}</span></li>`}${one.problem === null && beganOf(one)}${problemsOf(one)}
      </ul>
      <p class="choices">
        ${
          one.problem === null
            ? html`${askOf(one.project, ask)}<a class="later" href="${allAbout(page, one)}"
                  >See when it came</a
                >`
            : html`<a class="choice" href="${allAbout(page, one)}">See what can be done</a>`
        }
      </p>
    </article>
    ${besideOf(page)}
  </div>`
}

/** The same where nothing went worse or better: how much there was of what the project is there for. */
const vitalOf = (page: HappenedPage): Html | null =>
  page.vital &&
  html`<div class="news">
    ${largeColumns(
      { ...page.vital, span: page.span, releases: page.releases, ends: page.ends },
      Wording.text(page.vital.says),
    )}${besideOf(page)}
  </div>`

const alsoOf = (page: HeadOfAny, one: Story): Html =>
  html`<li>
    <a href="${allAbout(page, one)}"
      >${!one.isWrong && cameOf(one)}<b class="nm">${says(one)}</b
      ><span class="no">${standsOf(one)}</span
      >${smallColumns({ ...one, before: null, span: page.span, story: one })}</a
    >
  </li>`

/** Some stories under what they have in common, of which the first few are seen at once. */
const toldAs = (name: string, page: HappenedPage, stories: readonly Story[]): Html | false => {
  const [shown, folded] = [stories.slice(0, BESIDE), stories.slice(BESIDE)]
  return (
    shown.length > 0 &&
    html`<section>
      <h2>${name}</h2>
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
                  ${standsOf(one)}
                </li>`,
            )}
          </ul>
          ${folded.length > FOLDED && html`<p class="rest">${many(folded.length - FOLDED)} others as well.</p>`}
        </details>`
      }
    </section>`
  )
}

/** What stands beside what a page opens with: what else went wrong, and then what else changed. */
const besideOf = (page: HappenedPage): Html | false => {
  const { lead, wrong, also } = page
  const [went, errors] = [
    toldAs(lead?.isWrong ? 'What else went wrong' : 'What went wrong', page, wrong),
    errorsOf(page),
  ]
  const changed = toldAs(lead?.isWrong === false ? 'What else changed' : 'What changed', page, also)
  return (
    [went, errors, changed].some((one) => one !== false) &&
    html`<div class="told">${went}${errors}${changed}</div>`
  )
}

/** What there is to tell of one project. */
const newsOf = (page: HappenedPage): Html | null =>
  page.lead === null ? vitalOf(page) : leadOf(page, page.lead)

const freshOf = (page: HappenedPage): Html | null =>
  page.fresh &&
  partOf(
    'What is new',
    html`<details class="fold">
      <summary>${Wording.text(page.fresh.says)}</summary>
      ${rankOf(page, page.fresh.events)}${moreOf(page.fresh.more)}
    </details>`,
  )

const RATED = {
  good: ['good', 'better'],
  'could be better': ['fair', 'fair'],
  poor: ['bad', 'worse'],
} as const

/** How good it is by a word behind its shape. */
export const ratedOf = (rating: TimingTold['rating'], isFirst = false): Html | false => {
  if (rating === null) return false
  const [tone, shape] = RATED[rating]
  const word = isFirst ? capital(rating) : rating
  return html`<span class="rated ${tone}"><i class="shape ${shape}"></i>${word}</span>`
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

/** One bar for all of them, in which the good, the fair and the poor each have their share. */
const sharesOf = (shares: SharesTold): Html =>
  html`<div class="how-good">
    <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
      ${shares.map(({ rating, share }, nth) => {
        const from = shares.slice(0, nth).reduce((sum, one) => sum + one.share, 0)
        return html`<rect
          class="${RATED[rating][0]}"
          x="${(100 * from).toFixed(1)}"
          width="${Math.max(0.5, 100 * share - 0.3).toFixed(1)}"
          height="8"
        />`
      })}
    </svg>
    <ul>
      ${shares.map(({ rating, says: share }) => html`<li><b>${share}</b>${ratedOf(rating)}</li>`)}
    </ul>
  </div>`

/** How long one thing takes. */
export const timingPageOf = (page: HappenedTimingPage): Html => {
  const { timing, answer, known, ranges, shares, good, says: sentence } = page
  // Behind the last one that anything fell into nothing is told.
  const last = ranges.findLastIndex(({ now }) => now > 0)
  const most = Math.max(...ranges.map(({ now }) => now), 1)
  const line = lineWithGaps(timing.days, Wording.text(sentence), good)
  return html`${headOf(page, {
      over:
        timing.verdict === null
          ? ratedOf(timing.rating, true)
          : cameOf({ verdict: timing.verdict }),
      answer,
      ...(answer !== null && { about: timing.means }),
    })}${shares.length > 0 && sharesOf(shares)}${line}${
      line &&
      html`${endsOf(page.ends)}${good !== null && html`<p class="was-then good-key"><i></i>Up to here it is good</p>`}`
    }
    <ul class="known">
      ${known.map((one) => html`<li>${iconOf('tally')}<span>${Wording.text(one)}</span></li>`)}
    </ul>
    ${partOf(
      'In which range',
      html`<ol class="rank ranges">
        ${ranges.slice(0, last + 1).map(
          ({ name, now, rating }) =>
            html`<li>
              <div class="${rating !== null && RATED[rating][0]}">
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
  freshOf(page),
  measuredOf(page.project, page.measured),
]

/** Whether more or fewer people came than usual, above the sentence that says how many. */
const movedOf = ({ vital }: HappenedPage): Html | null => {
  if (vital?.isWhoCame !== true || vital.moved === null || vital.moved === 'as usual') return null
  return cameOf({ verdict: vital.moved === 'more' ? 'better' : 'worse' })
}

/** The page of what happens, with what changed as its news. */
export const newsPageOf = (page: HappenedPage): Html =>
  page.groups.length === 0
    ? html`${headOf(page)}${page.awaits && awaitedOf(page.awaits)}${measuredOf(page.project, page.measured)}`
    : html`${headOf(page, {
          over: page.lead === null ? movedOf(page) : !page.lead.isWrong && cameOf(page.lead),
          under: viewsOf(page, 'news'),
        })}${newsOf(page)}
        ${page.cameFor !== null && rankingOf(page.project, page.cameFor, true)}${answersOf(page)}
        <div class="others">${restOf(page)}</div>`

/** All that is known of one event. */
export const eventPageOf = (page: HappenedEventPage): Html => {
  const {
    project,
    timing,
    story,
    shares,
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
    answer,
    about,
    kinds,
  } = page
  const heard = [
    timing !== null &&
      html`<li>
        ${iconOf('tally')}<span
          >It is a range of <a href="${groupAt(page, timing)}">${timing}</a>.</span
        >
      </li>`,
    story && html`${whenOf(story)}${problemsOf(story)}`,
    shares.map(
      ({ group, says: share }) =>
        html`<li>
          ${iconOf('tally')}<span
            >It is <b>${share}</b> of <a href="${groupAt(page, group)}">${group}</a>.</span
          >
        </li>`,
    ),
    swing && html`<li>${iconOf('tally')}<span>${Wording.text(swing)}</span></li>`,
    aloneOf(who),
  ]
  return html`${headOf(page, {
      over: story && cameOf(story),
      answer,
      about,
    })}${largeColumns({ each, before, span, story, releases, ends }, swing ? Wording.text(swing) : 'How often it came.')}
    <ul class="known">
      ${heard}
    </ul>
    ${ask !== null && html`<p class="choices">${askOf(project, ask)}</p>`}
    <div class="pair">
      ${kinds !== null && partOf('Which kinds', rankOf(page, kinds))}${beside.map(
        ({ group, holds, more }) =>
          partOf(
            group,
            html`${rankOf(page, holds, page.at)}${moreOf(more)}
              <p class="rest"><a href="${groupAt(page, group)}">All of ${group}</a></p>`,
          ),
      )}
      ${who.length > 1 && partOf('Who did it', whoOf(who))}
    </div>
    <p class="its-words">In the code: ${words.map((word) => html`<code>${word}</code>`)}</p>`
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
  const { group, holds, title, steps, more, silent, span, ends, releases, answer } = page
  return html`${headOf(page, { answer })}${largeColumns({ each: group.each, span, releases, ends }, `${group.name}, over time.`)}
  ${steps !== null && partOf('Step by step', stepsOf(page, steps))}
  ${
    steps === null &&
    holds.length > 0 &&
    partOf(
      title,
      html`<ul class="rows two">
        ${holds.map((one) =>
          rowOf(
            {
              ...one,
              before: markedBy(one.verdict),
              after: one.share !== null && html`<small>${one.share} of all</small>`,
            },
            span,
            one.at === null ? null : behind(page, one.at),
          ),
        )}
      </ul>`,
    )
  }
  ${moreOf(more)}${moreOf(silent)}`
}
