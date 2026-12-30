import {
  Wording,
  type Answered,
  type HappenedEventPage,
  type HappenedGroup,
  type HappenedHead,
  type HappenedPage,
  type InSpan,
  type TimingInSpan,
  type NamedCount,
  type Turn,
  type Judged,
  type Verdict,
  type Came,
  type Story,
} from '@reflex/handover'
import { smallColumns } from './columns.ts'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { toneOf } from './line.ts'
import { Sentence } from './sentence.ts'

// What the pages of what happens have in common: docs/specs/004-interface-design/pages.md.

const DIGITS = new Intl.NumberFormat('en-GB')

/** How many, by its digits. */
export const many = (count: number): string => DIGITS.format(count)

/** A share stays on one line with its sign. */
export const unbroken = (says: string): string => says.replaceAll(' %', '\u00A0%')

/** Worse is a triangle, better a disc and neither a ring, so that nobody has to tell them by their colour. */
export const shapeOf = (verdict: Verdict): Html => html`<i class="shape ${verdict}"></i>`

const CAME = { worse: 'Got worse', better: 'Got better', neither: 'Changed' } as const

/** What is said above a story, in a word or two. */
const kindOf = ({ came, verdict }: Pick<Story, 'came' | 'verdict'>): string =>
  came === 'changed' ? CAME[verdict] : 'Went wrong'

/** What came of it, in words behind its shape. */
export const cameOf = ({
  verdict,
  came = 'changed',
}: {
  readonly verdict: Verdict
  readonly came?: Came
}): Html =>
  html`<span class="kick ${toneOf(verdict)}"
    >${shapeOf(verdict)}<span>${kindOf({ came, verdict })}</span></span
  >`

/** The shape before a name, with what it means for whoever cannot see it. */
export const markedBy = (verdict: Verdict | null): Html | false =>
  verdict !== null && html`${shapeOf(verdict)}<span class="vh">${CAME[verdict]}: </span>`

export const turnOf = (turn: Turn | null, verdict: Verdict | null = null): Html =>
  html`<span class="turn ${turn?.to} ${verdict !== null && toneOf(verdict)}"
    >${turn && unbroken(turn.says)}</span
  >`

/** The same of a number whose name says nothing of that, so the word stands behind it. */
export const judgedTurnOf = (turn: Turn | null, judged: Judged): Html =>
  judged === null
    ? turnOf(turn)
    : html`<span class="turn ${turn?.to} ${toneOf(judged)}"
        >${turn && unbroken(turn.says)}, ${judged}</span
      >`

/** What stands above a page of one project, or of all of them, which is null. */
export type HeadOfAny = Omit<HappenedHead, 'project' | 'times'> & {
  readonly project: string | null
  readonly times: readonly TimeOfPage[]
}

/** One of the times that a page can be about. Of all projects no number stands beside it. */
type TimeOfPage = InSpan | TimingInSpan | Pick<InSpan, 'span' | 'name'>

const inTime = (one: TimeOfPage): Html | false => {
  if (!('now' in one)) return false
  return 'turn' in one
    ? html`<b>${many(one.now)}</b>${turnOf(one.turn)}`
    : html`<b>${one.now ?? 'too few'}</b
        >${one.was !== null && html`<span class="turn">was ${one.was}</span>`}`
}

/** A project, in the days that a page is about. */
type InDays = Pick<HappenedHead, 'project' | 'span'>

const ofDays = ({ span }: Pick<HappenedHead, 'span'>): string => `?days=${span}`

/** Where all of a story stands: a problem has its own page, with what can be done about it. */
export const allAbout = (
  { span }: Pick<HappenedHead, 'span'>,
  { project, at, problem }: Story,
): string => (problem === null ? behind({ project, span }, at) : `/${project}/${problem}`)

/** Where something behind the page of what happens is, in the same days. */
export const behind = (page: InDays, at: string): string =>
  `/${page.project}/happened/${at}${ofDays(page)}`

export const groupAt = (page: InDays, name: string): string =>
  behind(page, encodeURIComponent(name))

/** Where all of one row is: a group of a project, or a project among all of them. */
export const rowAt = (
  { project, span }: Pick<HeadOfAny, 'project' | 'span'>,
  name: string,
): string =>
  project === null ? `/${name}/happened${ofDays({ span })}` : groupAt({ project, span }, name)

/** What a row is called: a group by its name, and a project as every page has it. */
export const nameOf = ({ project }: Pick<HeadOfAny, 'project'>, name: string): Html | string =>
  project === null ? Sentence.name(name) : name

/** The two ways to look at what happens, of the same days. */
export const viewsOf = (page: HeadOfAny, shown: 'news' | 'field'): Html => {
  const at = (within: string) => `/${page.project ?? '_'}/${within}${ofDays(page)}`
  const current = html` aria-current="page"`
  return html`<nav class="views" aria-label="How to look at it">
    <a href="${at('happened')}" ${shown === 'news' && current}>What stands out</a>
    <a href="${at('field')}" ${shown === 'field' && current}>Everything</a>
  </nav>`
}

/** One large number under the name of what it is of: docs/specs/004-interface-design/parts.md, "One large number". */
const answerOf = ({ name, number, of, beside }: Answered): Html =>
  html`<h1 class="answer">
      <span>${name}<i class="vh">: </i></span><b>${unbroken(number)}</b> <small>${of}</small>
    </h1>
    ${beside !== null && html`<p class="beside">${Wording.text(beside)}</p>`}`

/** The first sentence, and the times that the page can be about. */
export const headOf = (
  { says, below, until, times, span: asked }: HeadOfAny,
  {
    over,
    under,
    answer = null,
    about,
  }: {
    readonly over?: Html | null | false
    readonly under?: Html | false
    /** What stands there in the place of the first sentence, as one large number. */
    readonly answer?: Answered | null
    /** What stands under that, in the place of all that is said to whoever sees no colours. */
    readonly about?: string
  } = {},
): Html => {
  // A project that is younger than what was asked for is told whole by the longest time that it has.
  const span = times.some((one) => one.span === asked) ? asked : times.at(-1)?.span
  return html`<div class="head">
    <div>
      ${over}
      ${answer === null ? html`<h1>${Sentence.plain(says.map((part) => ({ ...part, text: unbroken(part.text) })))}</h1>` : answerOf(answer)}
      ${(about ?? Wording.text(below)) !== '' && html`<p class="below">${about ?? Sentence.plain(below)}</p>`}
      ${times.length === 1 && html`<p class="until">${Sentence.plain(until)}</p>`}${under}
    </div>
    ${
      times.length > 1 &&
      html`<div>
        ${html`<nav class="times" aria-label="In which days">
          ${times.map(
            (one) =>
              html`<a href="?days=${one.span}" ${one.span === span && html` aria-current="true"`}
                >${one.name}${inTime(one)}</a
              >`,
          )}
        </nav>`}
        <p class="until">${Sentence.plain(until)}</p>
      </div>`
    }
  </div>`
}

/** A few groups more than there are rows for have one as well, for a list of two is no help. */
const FEW = 2

/** The groups that have a row, and the others as links: such as nothing changed in, and such as did not come. */
export const mostFirst = (
  page: HeadOfAny & Pick<HappenedPage, 'groups'>,
  rows: number,
): {
  readonly shown: readonly HappenedGroup[]
  /** Whether each of which anything came has a row. */
  readonly isAll: boolean
  readonly named: Html
} => {
  const quiet = page.groups.filter(({ isQuiet }) => isQuiet)
  const groups = page.groups.filter(({ isQuiet }) => !isQuiet)
  const isAll = groups.length <= rows + FEW
  const inOrder = isAll
    ? groups
    : groups.toSorted((one, other) => other.changed.length - one.changed.length)
  const others = isAll ? [] : inOrder.slice(rows)
  const linked = (its: readonly HappenedGroup[]) =>
    its.map(
      ({ name }, nth) =>
        html`${nth > 0 && ', '}<a href="${rowAt(page, name)}">${nameOf(page, name)}</a>`,
    )
  return {
    shown: isAll ? groups : inOrder.slice(0, rows),
    isAll,
    named: html`${
      others.length > 0 &&
      html`<p class="rest">And ${many(others.length)} more: ${linked(others)}.</p>`
    }${quiet.length > 0 && html`<p class="rest">Not in these days: ${linked(quiet)}.</p>`}`,
  }
}

export const partOf = (name: string, within: Html): Html =>
  html`<section>
    <h2>${name}</h2>
    ${within}
  </section>`

export const moreOf = (more: Wording | null): Html | null =>
  more && html`<p class="rest">${Wording.text(more)}</p>`

/** A bar as long as its share of the longest, or none of nothing. */
export const barOf = (share: number): Html =>
  html`<svg aria-hidden="true">
    ${share > 0 && html`<rect width="${Math.max(1, Math.round(100 * share))}%" height="4" rx="2" />`}
  </svg>`

/** Some names with a bar each, the longest of the most frequent. */
export const rankOf = (
  page: HeadOfAny,
  all: readonly NamedCount[],
  /** The one that the page is about, by its address. */
  itself: string | null = null,
): Html => {
  const most = Math.max(...all.map(({ now }) => now), 1)
  return html`<ol class="rank">
    ${all.map(({ project, name, at, now, turn, verdict }) => {
      const its = html`<span>${markedBy(verdict)}${name}</span
        ><b>${many(now)}</b>${turnOf(turn, verdict)}<svg aria-hidden="true">
          <rect width="${Math.max(1, Math.round((100 * now) / most))}%" height="4" rx="2" />
        </svg>`
      return html`<li>
        ${at === null ? html`<div>${its}</div>` : html`<a href="${behind({ project, span: page.span }, at)}" ${at === itself && html` aria-current="page"`}>${its}</a>`}
      </li>`
    })}
  </ol>`
}

type Row = Pick<NamedCount, 'now' | 'turn' | 'each'> & {
  readonly name: Html | string
  /** What stands before its name, or behind it. */
  readonly before?: Html | false
  readonly after?: Html | false
  readonly verdict?: Verdict | null
}

/** Something that happens, with its line and its number. */
export const rowOf = (
  { name, now, turn, each, before, after, verdict = null }: Row,
  span: number,
  to: string | null,
): Html => {
  const its = html`<span class="nm">${before}<b>${name}</b>${after}</span
    >${smallColumns({ each, span }) ?? html`<i></i>`}<b class="no">${many(now)}</b
    >${turnOf(turn, verdict)}`
  return html`<li>${to === null ? html`<div>${its}</div>` : html`<a href="${to}">${its}</a>`}</li>`
}

const DOERS = { person: 'person', pipeline: 'server', agent: 'code' } as const

const ALONE = {
  person: 'People did all of it.',
  agent: 'Agents did all of it.',
  pipeline: 'All of it was automatic.',
} as const

/** Who did all of it, or nothing where more than one did some. */
export const aloneOf = ([one, ...others]: HappenedEventPage['who']): Html | false =>
  one !== undefined &&
  others.length === 0 &&
  html`<li>${iconOf(DOERS[one.doer])}<span>${ALONE[one.doer]}</span></li>`

/** Who did it, each with their number. */
export const whoOf = (who: HappenedEventPage['who']): Html =>
  html`<ul class="who-did">
    ${who.map(
      ({ doer, name, now, share }) =>
        html`<li>
          ${iconOf(DOERS[doer])}<span>${name}</span><b>${many(now)}</b
          ><span class="turn">${share}</span>
        </li>`,
    )}
  </ul>`
