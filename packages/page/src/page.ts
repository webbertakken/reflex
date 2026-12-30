import {
  Wording,
  type AccountPage,
  type CameOf,
  type EndedAccount,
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
  type ProblemPage,
  type ProjectPage,
  type Thing,
} from '@reflex/handover'
import { accountOf, beginsAtHome, endedOf } from './account.ts'
import { agentsSay } from './agents-say.ts'
import { columnsOf, workOf } from './at-work.ts'
import { formsOf, markedOf, saidOf } from './choices.ts'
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
import { problemOf } from './problem.ts'
import { projectOf } from './project.ts'
import { largeRoundsOf, roundsOf } from './rounds-line.ts'
import { Sentence, withBlanks } from './sentence.ts'
import { shell, type Setting } from './shell.ts'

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
        <a class="bar" href="${address(asked, { as: 'text' })}">As an agent reads it</a>
      </li>
    </ul>
  </details>`
}

/** What a thing is called by within its project: a problem, a fact, or trust in a kind of repair. */
const withinOf = ({ number, fact }: Thing): string => fact ?? String(number ?? 'trust')

const nameOf = (thing: Thing): string =>
  [thing.project, thing.kind ?? withinOf(thing)].join('-').replaceAll(/[^\da-z]+/gi, '-')

/** Where the facts of a thing are, as in `/harbour/51`. */
const factsOf = (thing: Thing): string => `/${thing.project}/${withinOf(thing).replace(/\/.*/, '')}`

/** Whether its sentence names the page of a site on which it came. */
const isPlaced = ({ says, on = '' }: Thing): boolean => Wording.text(says).includes(on)

const whoOf = ({ project, number, on }: Thing): Html =>
  html`<div class="who">
    ${on === undefined && KnownBy.smallFace(project)}<span
      >${on === undefined ? Sentence.name(project) : `On ${on}`}
      ${number !== undefined && html`<span class="id">${number}</span>`}</span
    >
  </div>`

const wordsOf = (words: string): Html => html`<p class="words">${withBlanks(words)}</p>`

const choicesOf = (
  thing: Thing,
  first: 'first' | '',
  next: string,
  more: Html | false = false,
): Html | undefined =>
  thing.choices &&
  formsOf(thing.choices, { to: `/${thing.project}/${withinOf(thing)}`, first, next, more })

/** What a thing shows for it: its errors, its rounds, or the repairs that held. */
const evidenceOf = ({ chart, line, held }: Thing, away: number): Html | null => {
  if (line !== undefined) return roundsOf(line)
  if (held !== undefined) {
    const marks = Array.from({ length: Math.min(held, 9) }, () => markOf('proven'))
    return html`<span class="held">${marks}${markOf('needs a person')}</span>`
  }
  return chart === undefined ? null : dots(chart, 'small', away)
}

type Place = {
  readonly away: number
  readonly isOpen: boolean
  readonly next: string
  readonly isAtHome: boolean
}

/** What needs a person: one sentence with its evidence, which opens. */
const thingOf = (thing: Thing, { away, isOpen, next, isAtHome }: Place): Html => {
  const { number, mark, says, about, stands, words, counted, chart, line, said, withoutYou } = thing
  const whose = factsOf(thing)
  const at = number === undefined ? thing.fact && `/${thing.project}/${thing.fact}` : whose
  const more = at !== undefined && html`<a class="more-of" href="${at}">More about it</a>`
  return html`<li class="thing" id="${nameOf(thing)}">
    <details${isOpen && html` open`}>
      <summary>
        ${!(isAtHome && isPlaced(thing)) && whoOf(thing)}
        <div class="says">
          <h3>${mark === 'failed' && markOf(mark)}${Sentence.plain(says)}</h3>
          ${about && html`<p class="quiet">${Sentence.plain(about)}</p>`}
          ${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
          ${said && markedOf(said)}
        </div>
        <div class="evidence">${evidenceOf(thing, away)}</div>
      </summary>
      <div class="body">
        ${words !== undefined && wordsOf(words)}
        ${counted && html`<p class="quiet">${Sentence.of(counted, whose)}</p>`}
        ${chart && html`<div class="chart">${dots(chart, 'large', away)}</div>`}
        ${line && html`<div class="chart">${largeRoundsOf(line)}</div>`}
        ${withoutYou && html`<p class="quiet"><b>Without you:</b> ${Sentence.of(withoutYou, whose)}</p>`}
        ${choicesOf(thing, 'first', next, more)}
      </div>
    </details>
  </li>`
}

/** An error that nobody is asked to repair. */
const rowOf = (thing: Thing, away: number): Html => {
  const { project, number, mark, says, on, stands, chart, line } = thing
  const whose = factsOf(thing)
  return html`<li class="row" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3><a href="${whose}">${Sentence.plain(says)}</a></h3>
      ${on !== undefined && !isPlaced(thing) && html`<p>On ${on}</p>`}
      <p>
        ${on === undefined && html`${KnownBy.smallFace(project)}${Sentence.name(project)}`}
        <span class="id">${number}</span>. ${Sentence.of(stands, whose)}
      </p>
      ${choicesOf(thing, '', 'usage')}
    </div>
    ${chart && dots(chart, 'tiny', away)}${line && roundsOf(line)}
  </li>`
}

/** What somebody asked at a fact, on the page of its problem or on one that has to say whose it is. */
const whyOf = (thing: Thing, isAmongOthers: boolean): Html => {
  const { project, number, mark, says, about, stands, said } = thing
  const whose = factsOf(thing)
  const id = number !== undefined && html` <a class="id" href="${whose}">${number}</a>`
  return html`<li class="row why" id="${nameOf(thing)}">
    ${markOf(mark)}
    <div>
      <h3>${Sentence.of(says, whose)}</h3>
      <p>
        ${isAmongOthers && html`${KnownBy.smallFace(project)}${Sentence.name(project)}${id}. ${Sentence.plain(about)} `}${Sentence.plain(stands)}
      </p>
      ${said && html`<p>${saidOf(said)}</p>`} ${choicesOf(thing, '', 'usage')}
    </div>
  </li>`
}

/** On the page of its project nothing says whose it is, and of a tool what goes on is folded. */
type Stands = { readonly isAtHome: boolean; readonly isFolded: boolean }

/** What goes on without anybody: what agents do with each problem, and what was asked at a fact. */
const lookOf = (part: Part, { isAtHome, isFolded }: Stands): Html => {
  const rows = part.things.flatMap((thing) => {
    const { progress, says, project, number, on, said } = thing
    if (progress === undefined) return []
    const whose = {
      says: Sentence.plain(says),
      stands: Sentence.of(thing.stands, factsOf(thing)),
      id: nameOf(thing),
      to: factsOf(thing),
      project,
      number: String(number),
      on,
      isKnown: isAtHome && isPlaced(thing),
    }
    const more = html`${said && html`<p>${saidOf(said)}</p>`}${choicesOf(thing, '', 'usage')}`
    return [{ progress, drawn: workOf(whose, progress, more) }]
  })
  const others = part.things.filter(({ progress }) => progress === undefined)
  const drawn = html`${rows.length > 0 && columnsOf(rows)}${
    others.length > 0 &&
    html`<ul>
      ${others.map((thing) => whyOf(thing, true))}
    </ul>`
  }`
  return isFolded
    ? foldOf('look', 'What agents do', agentsSay(part), drawn)
    : inPart(part, 'What agents do', drawn)
}

const isToDo = ({ name }: Part): boolean => name === 'Decide' || name === 'Check'

/** What needs a person, each of which opens, and what goes on without one, each a row. */
const partsOf = (
  parts: readonly Part[],
  away: number,
  stands: Stands = { isAtHome: false, isFolded: false },
): { readonly toDo: readonly Html[]; readonly goesOn: readonly Html[] } => {
  const toDo = parts.filter(isToDo)
  // Later leads to the next thing, whichever part that is in, and after the last to who uses it.
  const inOrder = [...toDo.flatMap(({ things }) => things.map(nameOf)), 'usage']
  const placeOf = (thing: Thing): Place => {
    const at = inOrder.indexOf(nameOf(thing))
    return {
      away,
      isOpen: at === 0,
      next: String(inOrder[at + 1]),
      isAtHome: stands.isAtHome,
    }
  }

  return {
    toDo: toDo.map((part) =>
      partOf(
        part,
        part.things.map((thing) => thingOf(thing, placeOf(thing))),
      ),
    ),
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

    const { toDo, goesOn } = partsOf(page.parts, page.away)

    const main = html`<h1>${headline.map(inHeadline)}</h1>
      <p class="below">${Sentence.of(below)}</p>
      ${nearing.map((says) => html`<p class="silent">${Wording.text(says)}</p>`)}
      <div class="board">
        ${lanesOf(page)}${toDo.length > 0 && html`<div class="yours" id="yours">${toDo}</div>`}
      </div>
      <div class="goes-on" id="usage">${goesOn}</div>`
    return shell(
      {
        title,
        asText,
        look: 'first',
        bar: sinceOf(page, setting.asked),
        happened: happenedIn(page),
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
        main: foundOf(page, setting.asked, (problem) => rowOf(problem, Infinity)),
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
        whose: html`<a href="/${page.project}">${page.project}</a><a href="${page.back}">Lines</a>`,
        main: linePageOf(page),
      },
      setting,
    ),

  /** One of them, with its lines. */
  ofFault: (page: FaultPage, setting: Setting): string =>
    shell(
      {
        title: `${page.said.map(({ text }) => text).join('')} · ${page.project} · Reflex`,
        asText: `${page.here}&as=text`,
        look: 'lines',
        whose: html`<a href="/${page.project}">${page.project}</a><a href="${page.back}">Errors</a
          ><b>${page.number}</b>`,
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
          <span class="id">${thing.number}</span>`,
        main: problemOf(page, (why) => whyOf(why, false)),
      },
      setting,
    )
  },

  /** An account, with what came of what somebody just did there. */
  ofAccount: (page: AccountPage, cameOf: CameOf | null, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        asText: `/${page.account}?as=text`,
        look: 'account',
        main: accountOf(page, cameOf),
      },
      setting,
    ),

  /** An account that somebody ended, with why it was not taken back or changed. */
  ofEnded: (page: EndedAccount, cameOf: CameOf | null, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        asText: `/${page.account}?as=text`,
        look: 'account',
        main: endedOf(page, cameOf),
      },
      setting,
    ),

  /** A fact at its own address, for whoever has no script, or was sent there. */
  ofFact: (page: FactPage, setting: Setting): string => {
    const { project, number, says, about } = page
    const main = html`${saidLarge(page)}
      <p class="below">
        ${Sentence.name(project)}${number !== undefined && html` <span class="id">${number}</span>`}.
        ${Sentence.plain(about)}
      </p>
      ${factOf(page)}`
    const asText = `/${page.address}?${new URLSearchParams({ ...setting.asked, as: 'text' })}`
    return shell({ title: `${Wording.text(says)}, ${project}. Reflex`, asText, main }, setting)
  },
} as const
