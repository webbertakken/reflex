import {
  Wording,
  type FactPage,
  type FindPage,
  type FirstPage,
  type HappenedEventPage,
  type HappenedEverywherePage,
  type HappenedGroupPage,
  type HappenedHead,
  type ErrorsPage,
  type FaultPage,
  type LinePage,
  type LinesPage,
  type HappenedPage,
  type HappenedTimingPage,
  type Part,
  type Progress,
  type ProblemPage,
  type ProjectPage,
  type ReportPage,
  type ReportsPage,
  type Thing,
  FaultStanding,
} from '@reflex/handover'
import { AccountHtml } from './account-html.ts'
import { beginsAtHome } from './account.ts'
import { agentsSay } from './agents-say.ts'
import { columnsOf, workOf } from './at-work.ts'
import { saidOf } from './choices.ts'
import { DaybookHtml } from './daybook-html.ts'
import { dots } from './dots.ts'
import { errorsPageOf } from './errors.ts'
import { factOf, saidLarge } from './fact.ts'
import { faultPageOf } from './fault.ts'
import { foundOf } from './found.ts'
import { everywherePageOf } from './happened-everywhere.ts'
import { fieldPageOf } from './happened-field.ts'
import { behind, groupAt } from './happened-parts.ts'
import { eventPageOf, groupPageOf, newsPageOf, timingPageOf } from './happened.ts'
import { html, type Html } from './html.ts'
import { foldedOf, foldOf, inPart, partOf } from './in-part.ts'
import { KnownBy } from './known-by.ts'
import { lanesOf } from './lanes.ts'
import { linePageOf } from './log-line.ts'
import { linesPageOf } from './log-lines.ts'
import { markOf } from './mark.ts'
import { MeasuredHtml } from './measured-html.ts'
import { numbered } from './numbered.ts'
import { problemOf } from './problem.ts'
import { projectOf } from './project.ts'
import { reportOf } from './report.ts'
import { reportsOf } from './reports.ts'
import { roundsOf } from './rounds-line.ts'
import { Sentence } from './sentence.ts'
import { shell, type Setting } from './shell.ts'
import { ThingCard, type Place } from './thing-card.ts'

const DAY = 86_400_000

const EARLIER = [
  ['a day ago', DAY],
  ['a week ago', 7 * DAY],
  ['a month ago', 30 * DAY],
] as const

/** The same page, but asked for otherwise. */
const address = (asked: Setting['asked'], otherwise: Record<string, string>): string =>
  `/?${new URLSearchParams({ ...asked, ...otherwise })}`

/** Since when the page tells, and how to set that back. */
const sinceOf = ({ since, now }: FirstPage, asked: Setting['asked']): Html => {
  const earlier = EARLIER.map(([says, ago]) => {
    const from = new Date(now - ago).toISOString()
    return html`<li><a class="bar" href="${address(asked, { since: from })}">Since ${says}</a></li>`
  })

  const { since: chosen, ...rest } = asked
  const lastLook =
    chosen !== undefined &&
    html`<li><a class="bar" href="${address(rest, {})}">Since you last looked</a></li>`

  return html`<details class="since">
    <summary class="bar box">${Wording.text(since).replace(/\.$/, '')}</summary>
    <ul>
      ${lastLook}${earlier}
      <li class="narrow">
        <a class="bar" href="${address(asked, { as: 'text' })}">As text</a>
      </li>
    </ul>
  </details>`
}

/** An error that nobody is asked to repair. */
const rowOf = (thing: Thing, away: number): Html => {
  const { project, number, mark, says, on, stands, chart, line } = thing
  const whose = ThingCard.factsOf(thing)
  return html`<li class="row" id="${ThingCard.nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3><a href="${whose}">${Sentence.plain(says)}</a></h3>
      ${on !== undefined && !ThingCard.isPlaced(thing) && html`<p>On ${on}</p>`}
      <p>
        ${on === undefined && html`${KnownBy.smallFace(project)}${Sentence.name(project)}`}
        ${numbered(number)}. ${Sentence.of(stands, whose)}
      </p>
      ${ThingCard.smallChoicesOf(thing)}
    </div>
    ${chart && dots(chart, 'tiny', away)}${line && roundsOf(line)}
  </li>`
}

/** What somebody asked at a fact, on the page of its problem or on one that has to say whose it is. */
const whyOf = (thing: Thing, isAmongOthers: boolean): Html => {
  const { project, number, mark, says, about, stands, said } = thing
  const whose = ThingCard.factsOf(thing)
  const id = number !== undefined && html` <a class="id" href="${whose}">problem ${number}</a>`
  return html`<li class="row why" id="${ThingCard.nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3>${Sentence.of(says, whose)}</h3>
      <p>
        ${isAmongOthers && html`${KnownBy.smallFace(project)}${Sentence.name(project)}${id}. ${Sentence.plain(about)} `}${Sentence.plain(stands)}
      </p>
      ${said && html`<p>${saidOf(said)}</p>`} ${ThingCard.smallChoicesOf(thing)}
    </div>
  </li>`
}

/** On the page of its project nothing says whose it is, and of a tool what goes on is folded. */
type Stands = { readonly isAtHome: boolean; readonly isFolded: boolean }

/** Where nobody is at work, the work is over. */
const AT_WORK: ReadonlySet<Progress['is']> = new Set(['working', 'silent', 'waiting'])

/** What goes on without anybody: what agents do with each problem, and what was asked at a fact. */
const lookOf = (part: Part, { isAtHome, isFolded }: Stands): Html => {
  const rows = part.things.flatMap((thing) => {
    const { progress, project, number, on, said, report, stands = [] } = thing
    if (progress === undefined) return []
    const whose = {
      says: ThingCard.headOf(thing),
      id: ThingCard.nameOf(thing),
      to: ThingCard.factsOf(thing),
      project,
      number,
      from: report?.from,
      on,
      isKnown: isAtHome && !report && ThingCard.isPlaced(thing),
    }
    const more = html`${said && html`<p>${saidOf(said)}</p>`}${ThingCard.smallChoicesOf(thing)}`
    return [
      {
        progress,
        reads: Wording.text(stands),
        stands: Sentence.of(stands, ThingCard.factsOf(thing)),
        draw: (its: Html | false) => workOf({ ...whose, stands: its }, progress, more),
      },
    ]
  })
  const others = part.things.filter(({ progress }) => progress === undefined)
  const drawn = html`${rows.length > 0 && columnsOf(rows)}${
    others.length > 0 &&
    html`<ul>
      ${others.map((thing) => whyOf(thing, true))}
    </ul>`
  }`
  const isAtWork = part.things.some(
    ({ progress }) => progress !== undefined && AT_WORK.has(progress.is),
  )
  // Beside what people and agents do there, that would be a name for two things.
  const isAllClosed = part.things.every(({ progress }) => progress?.is === 'closed')
  const ofAgents = isAtHome ? 'Repairs' : isAtWork ? 'What agents do' : 'What agents repaired'
  const title = isAllClosed ? 'What is over' : ofAgents
  return isFolded ? foldOf('look', title, agentsSay(part), drawn) : inPart(part, title, drawn)
}

const isToDo = ({ name }: Part): boolean => name === 'Decide' || name === 'Can wait'

/** What needs a person, each of which opens, and what goes on without one, each a row. */
const partsOf = (
  parts: readonly Part[],
  away: number,
  stands: Stands = { isAtHome: false, isFolded: false },
): Readonly<Record<'decide' | 'canWait' | 'goesOn', readonly Html[]>> => {
  const toDo = parts.filter(isToDo)
  // Later leads to the next thing, whichever part that is in, and after the last to who uses it.
  const inOrder = [...toDo.flatMap(({ things }) => things.map(ThingCard.nameOf)), 'usage']
  const placeOf = (thing: Thing, name: Part['name']): Place => {
    const at = inOrder.indexOf(ThingCard.nameOf(thing))
    const looks = name === 'Can wait' ? 'one line' : at === 0 ? 'in full' : 'small'
    return { looks, next: String(inOrder[at + 1]), isAtHome: stands.isAtHome }
  }

  const drawnOf = (name: Part['name']) =>
    toDo
      .filter((part) => part.name === name)
      .map((part) =>
        partOf(
          part,
          part.things.map((thing) => ThingCard.of(thing, placeOf(thing, name))),
        ),
      )
  return {
    decide: drawnOf('Decide'),
    canWait: drawnOf('Can wait'),
    goesOn: parts
      .filter((part) => !isToDo(part))
      .map((part) =>
        part.name === 'Look'
          ? lookOf(part, stands)
          : foldedOf(
              part,
              part.things.map((thing) => rowOf(thing, away)),
            ),
      ),
  }
}

/** Where that is told which happens in all of these projects. */
const happenedIn = ({ lanes }: FirstPage): string | undefined => {
  const [first, ...others] = lanes
  if (first === undefined) return undefined
  return others.length === 0 ? `/${first.project}/happened` : '/_/happened'
}

/** The same around what a page tells of all projects. */
const aroundEverywhere = (
  { says, silent }: HappenedEverywherePage,
  { look, main }: { readonly look: 'everywhere' | 'field'; readonly main: Html },
  setting: Setting,
): string =>
  shell(
    {
      title: `${Wording.text(says)} Reflex`,
      asText: `/_/happened?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
      look,
      whose: html`<a class="wide" href="/">Every project</a
        ><span class="wide" aria-hidden="true">/</span><b>What happened</b>`,
      main: html`${main}${silent.map((one) => html`<p class="silent">${Wording.text(one)}</p>`)}`,
    },
    setting,
  )

/** What happens in a project, and what of it, around what such a page tells. */
const aroundHappened = (
  page: Pick<HappenedHead, 'project' | 'says'>,
  {
    at,
    name,
    look = 'happened',
    isTimed = false,
    main,
  }: {
    readonly at: string
    readonly name?: string
    readonly look?: 'happened' | 'field'
    readonly isTimed?: boolean
    readonly main: Html
  },
  setting: Setting,
): string => {
  const { project, says } = page
  const itself = `/${project}/happened`
  const asText = new URLSearchParams({ ...setting.asked, as: 'text' })
  return shell(
    {
      title: `${Wording.text(says)} ${project}. Reflex`,
      asText: `${at.replace(/\?.*/, '')}?${asText}`,
      look,
      isTimed,
      whose: html`<a href="/${project}">${Sentence.name(project)}</a>${
          name === undefined
            ? html`<span class="wide" aria-hidden="true">/</span><b class="wide">What happened</b>`
            : html`<span aria-hidden="true">/</span><a href="${itself}">What happened</a>`
        }`,
      main,
    },
    setting,
  )
}

/** How many things need this person leads to them. */
const inHeadline = (part: Wording[number]): Html =>
  part.is === 'you' ? html`<a class="you" href="#yours">${part.text}</a>` : Sentence.plain([part])

/** The first page as a person reads it, whole: docs/specs/004-interface-design/pages.md. */
export const PageHtml = {
  of: (page: FirstPage, setting: Setting): string => {
    const { headline, below, nearing, begins } = page
    const [title, asText] = [
      html`${headline.map((part) => (part.is === 'name' ? KnownBy.words(part.text) : part.text))}
      Reflex`,
      address(setting.asked, { as: 'text' }),
    ]
    if (begins !== null) {
      const main = html`<h1>${Sentence.plain(headline)}</h1>
        <p class="below">${Sentence.of(below)}</p>
        ${beginsAtHome(begins)}`
      return shell({ title, asText, look: 'account', main }, setting)
    }

    const { decide, canWait, goesOn } = partsOf(page.parts, page.away)

    const main = html`<h1>${headline.map(inHeadline)}</h1>
      <p class="below">${Sentence.of(below)}</p>
      ${nearing.map((says) => html`<p class="silent">${Wording.text(says)}</p>`)}
      <div class="board">
        ${decide.length > 0 && html`<div class="yours" id="yours">${decide}</div>`} ${lanesOf(page)}
        ${canWait.length > 0 && html`<div class="can-wait">${canWait}</div>`}
        <div class="goes-on" id="usage">${goesOn}</div>
      </div>`
    return shell(
      {
        title,
        asText,
        look: 'first',
        bar: sinceOf(page, setting.asked),
        happened: happenedIn(page),
        daybook: page.daybook ?? undefined,
        main,
      },
      setting,
    )
  },

  /** What was found by some words. */
  ofFound: (page: FindPage, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        asText: address(setting.asked, { as: 'text' }),
        look: 'found',
        main: foundOf(page, setting.asked),
      },
      setting,
    ),

  /** Who used a project, and all that needs somebody or goes on in it. */
  ofProject: (page: ProjectPage, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        look: 'project',
        asText: `/${page.project}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        happened: `/${page.project}/happened`,
        daybook: page.hasNotes ? `/${page.project}/days` : undefined,
        // It tells of no time that somebody was away.
        main: projectOf(
          page,
          partsOf(page.parts, Infinity, { isAtHome: true, isFolded: !page.isForItsPages }),
        ),
      },
      setting,
    ),

  /** What goes wrong in a project, by its log lines. */
  ofErrors: (page: ErrorsPage, setting: Setting): string =>
    shell(
      {
        title: `Errors in ${page.whose} · Reflex`,
        asText: `${page.list}${page.query}&as=text`,
        look: 'lines',
        whose: html`${page.project !== null && html`<a href="/${page.project}">${page.project}</a>`}<b
            >Errors</b
          >`,
        main: errorsPageOf(page),
      },
      setting,
    ),

  /** The log lines themselves. */
  ofLines: (page: LinesPage, setting: Setting): string =>
    shell(
      {
        title: `Lines of ${page.whose} · Reflex`,
        asText: `${page.list}${page.query}&as=text`,
        look: 'lines',
        whose: html`${page.project !== null && html`<a href="/${page.project}">${page.project}</a>`}<b
            >Lines</b
          >`,
        main: linesPageOf(page),
      },
      setting,
    ),

  /** One of those. */
  ofLine: (page: LinePage, setting: Setting): string =>
    shell(
      {
        title: `A line of ${page.project} · Reflex`,
        asText: `${page.here}&as=text`,
        look: 'lines',
        whose: html`<a href="/${page.project}">${page.project}</a
          ><a class="back" href="${page.back}">Lines</a>`,
        main: linePageOf(page),
      },
      setting,
    ),

  /** One of them, with its lines. */
  ofFault: (page: FaultPage, setting: Setting): string =>
    shell(
      {
        title: `${FaultStanding.inText(page.said)} · ${page.project} · Reflex`,
        asText: `${page.here}&as=text`,
        look: 'lines',
        whose: html`<a href="/${page.project}">${page.project}</a
          ><a class="back" href="${page.back}">Errors</a>`,
        main: faultPageOf(page),
      },
      setting,
    ),

  /** What happens in a project, with what changed as its news. */
  ofHappened: (page: HappenedPage, setting: Setting): string =>
    aroundHappened(
      page,
      {
        at: `/${page.project}/happened`,
        isTimed: page.timings !== null,
        main: newsPageOf(page),
      },
      setting,
    ),

  /** The same, with every event by how much it changed. */
  ofField: (page: HappenedPage, setting: Setting): string =>
    aroundHappened(
      page,
      {
        at: `/${page.project}/field`,
        look: 'field',
        isTimed: page.timings !== null,
        main: fieldPageOf(page),
      },
      setting,
    ),

  /** What happens in all projects, with what changed as its news. */
  ofHappenedEverywhere: (page: HappenedEverywherePage, setting: Setting): string =>
    aroundEverywhere(page, { look: 'everywhere', main: everywherePageOf(page) }, setting),

  /** The same, with every event by how much it changed. */
  ofFieldEverywhere: (page: HappenedEverywherePage, setting: Setting): string =>
    aroundEverywhere(page, { look: 'field', main: fieldPageOf(page) }, setting),

  /** All that is known of one event. */
  ofHappenedEvent: (page: HappenedEventPage, setting: Setting): string => {
    const { at, name } = page
    return aroundHappened(page, { at: behind(page, at), name, main: eventPageOf(page) }, setting)
  },

  /** How long one thing takes. */
  ofHappenedTiming: (page: HappenedTimingPage, setting: Setting): string => {
    const { name } = page.timing
    return aroundHappened(
      page,
      { at: groupAt(page, name), name, isTimed: true, main: timingPageOf(page) },
      setting,
    )
  },

  /** What happened in one group of events. */
  ofHappenedGroup: (page: HappenedGroupPage, setting: Setting): string => {
    const { name } = page.group
    return aroundHappened(
      page,
      {
        at: groupAt(page, name),
        name,
        isTimed: page.steps !== null,
        main: groupPageOf(page),
      },
      setting,
    )
  },

  ofDaybook: DaybookHtml.of,
  ofNotes: DaybookHtml.ofKind,

  ofMeasured: MeasuredHtml.of,
  ofMeasurement: MeasuredHtml.ofOne,

  /** All that is known of one problem. */
  ofProblem: (page: ProblemPage, setting: Setting): string => {
    const { thing } = page
    const itsAddress = `/${thing.project}/${thing.number}`
    return shell(
      {
        title: `${Wording.text(thing.says)} ${thing.project} ${thing.number}. Reflex`,
        asText: `${itsAddress}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        look: 'problem',
        whose: html`<a href="/${thing.project}">${Sentence.name(thing.project)}</a>
          ${numbered(thing.number)}`,
        main: problemOf(page, (why) => whyOf(why, false)),
      },
      setting,
    )
  },

  /** All that is known of what somebody reported. */
  ofReport: (page: ReportPage, setting: Setting): string => {
    const { project, number, title } = page
    return shell(
      {
        title: `${title.replaceAll(/\s+/g, ' ')} · ${project} · Reflex`,
        asText: `/${project}/reports/${number}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        look: 'report',
        whose: html`<a href="/${project}">${Sentence.name(project)}</a
          ><a class="back" href="/${project}/reports">Reports</a>`,
        main: reportOf(page),
      },
      setting,
    )
  },

  /** The list of them. */
  ofReports: (page: ReportsPage, setting: Setting): string => {
    const { project, says } = page
    return shell(
      {
        title: `${Wording.text(says)} ${project}. Reflex`,
        asText: `/${project}/reports?${new URLSearchParams({ ...setting.asked, as: 'text' })}`,
        look: 'reports',
        whose: html`<a href="/${project}">${Sentence.name(project)}</a
          ><span aria-hidden="true">/</span><b>Reports</b>`,
        main: reportsOf(page),
      },
      setting,
    )
  },

  ofAccount: AccountHtml.of,
  ofAwaited: AccountHtml.ofAwaited,
  ofEnded: AccountHtml.ofEnded,
  ofNowhere: AccountHtml.ofNowhere,

  /** A fact at its own address, for whoever has no script, or was sent there. */
  ofFact: (page: FactPage, setting: Setting): string => {
    const { project, number, asks, says, about } = page
    const main = html`${saidLarge(page)}
      <p class="below">
        <a href="/${project}${number !== undefined && html`/${number}`}"
          >${Sentence.name(project)}${number !== undefined && html` ${numbered(number)}`}</a
        >. ${Sentence.plain(about)}
      </p>
      ${factOf(page)}`
    const asText = `/${page.address}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`
    return shell(
      {
        title: `${asks ? Wording.text(asks) : `${Wording.text(says)}.`} ${project}. Reflex`,
        asText,
        main,
      },
      setting,
    )
  },
} as const
