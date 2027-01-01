import {
  Wording,
  type MeasuredThere,
  type ProblemPage,
  type Thing,
  type Trend,
} from '@reflex/handover'
import { notesBeside } from './daybook.ts'
import { dots } from './dots.ts'
import { faceOf, hasFace } from './faces.ts'
import { html, type Html } from './html.ts'
import { iconOf, type Icon } from './icons.ts'
import { roundsTable } from './measurement.ts'
import { oneIn } from './one-in.ts'
import { wroteOf } from './report-card.ts'
import { largeRoundsOf } from './rounds-line.ts'
import { Sentence, withBlanks } from './sentence.ts'
import { stagesOf } from './stages.ts'
import { stateOf } from './state.ts'
import { storyOf } from './story.ts'
import { shareOf, table, type Row } from './table.ts'
import { toTheLetter, versionOf } from './to-the-letter.ts'

const DAY = 86_400_000

const TRENDS: Readonly<Record<Trend['goes'], Icon>> = {
  worse: 'worse',
  better: 'better',
  stopped: 'tick',
  older: 'versions',
  same: 'same',
  once: 'few',
  few: 'few',
  quiet: 'few',
  began: 'began',
  returns: 'returns',
}

/** The number at the head of a sentence stands large, and the rest of that sentence under it. */
const countOf = (counted: Wording, address: string): Html => {
  const large = counted.slice(0, 1).map((part) => ({ ...part, text: part.text.replace(/ .*/, '') }))
  const small = counted.map((part, nth) =>
    nth === 0 ? { is: 'words' as const, text: part.text.replace(/^\S+/, '') } : part,
  )
  return html`<p class="many${Wording.text(large).length > 5 && ' long'}">
    ${Sentence.of(large, address)}
    <span>${Sentence.of(small, address)}</span>
  </p>`
}

/** How bad it is, and whether it grows. */
const howBadOf = ({ thing, state, trend, inRuns }: ProblemPage): Html => {
  const { project, number, counted, chart } = thing
  const isProven = state === 'proven'
  const colour = trend.goes === 'worse' ? 'bad' : isProven && trend.goes === 'stopped' && 'good'
  return html`<div class="how-bad${isProven && ' over'}">
    ${countOf(counted, `/${project}/${number}`)}
    ${chart && html`<div class="chart">${dots(chart, 'large', chart.from + DAY)}</div>`}
    <div class="pace">
      <p>
        <b class="${colour}">${iconOf(TRENDS[trend.goes])}${trend.says}</b>
        <span>${trend.how}</span>
      </p>
      ${
        inRuns &&
        html`<p>
          <b>${inRuns.says}</b>
          ${oneIn(inRuns.each)}
          <span>${inRuns.how}</span>
        </p>`
      }
    </div>
  </div>`
}

/** A part of the page. */
type Told = {
  readonly id: string
  readonly icon: Icon
  readonly name: string
  readonly within: Html
}

const moreOf = (more: Wording | null): Html | null =>
  more && html`<p class="more">${Wording.text(more)}</p>`

const measuredOf = ({ thing }: ProblemPage, { rows, range, known, of }: MeasuredThere): Told => ({
  id: 'measured',
  icon: 'measured',
  name: 'What was measured',
  within: html`<p>${Sentence.of(thing.counted, `/${thing.project}/${thing.number}`)}</p>
    ${table(
      ['Measurement', 'Middle', 'Rounds over'],
      rows.map(({ name, was, over, path }) => ({
        name: html`<a href="/${thing.project}/measured/${path}">${name}</a>`,
        cells: [was, over],
      })),
    )}
    ${known.map((one) => html`<p>${Wording.text(one)}</p>`)}
    ${range !== null && html`<p class="words">${toTheLetter(`git log --oneline ${range}`)}</p>`}
    ${
      of &&
      html`<h3>The last rounds of ${of.name}</h3>
        ${roundsTable(of.rounds)}`
    }`,
})

const ranOf = ({ place, platforms, onAll }: ProblemPage): Told => {
  const isKnown = platforms.some(({ platform }) => hasFace(platform))
  const rows = platforms.map(({ platform, version, errors, share }) => ({
    name: html`${isKnown && faceOf(platform)}${platform}
    ${version !== null && html`<span class="faint">${version}</span>`}`,
    cells: [shareOf(errors, share)],
  }))
  return {
    id: 'ran',
    icon: place,
    name: 'Where it ran',
    within: onAll
      ? html`<p class="quiet">${Sentence.plain(onAll)}</p>`
      : table(['Platform', 'Errors'], rows),
  }
}

/** So many versions stand there at once, and more of them behind a press. */
const FEW_VERSIONS = 3

const versionsOf = ({
  versions,
  inVersions: { having, all: many },
  moreVersions,
}: ProblemPage): Told => {
  const rows = versions.map(({ name, cameOut, runs, errors, share, hasRepair }): Row => ({
    name: html`${versionOf(name)}${hasRepair && html` <span class="faint">the repair</span>`}`,
    cells: [cameOut, runs, shareOf(errors, share)],
  }))
  const all = html`${table(['Version', 'Came out', 'Runs', 'Errors'], rows)}${moreOf(moreVersions)}`
  return {
    id: 'versions',
    icon: 'versions',
    name: 'In which versions',
    within:
      rows.length <= FEW_VERSIONS
        ? all
        : html`<details class="all">
            <summary>${having} of ${many} had it</summary>
            ${all}
          </details>`,
  }
}

const codeOf = ({ spots }: ProblemPage): Told => ({
  id: 'code',
  icon: 'code',
  name: 'Where in the code',
  within: table(
    ['Line', 'Version', 'Errors'],
    spots.map(({ name, version, errors }) => ({
      name: toTheLetter(name),
      cells: [versionOf(version), errors],
    })),
  ),
})

const pagesOf = ({ pages, morePages }: ProblemPage): Told => ({
  id: 'pages',
  icon: 'pages',
  name: 'On which pages',
  within: html`${table(
    ['Page', 'Errors'],
    pages.map(({ name, errors }) => ({ name: toTheLetter(name), cells: [errors] })),
  )}${moreOf(morePages)}`,
})

/** All that is known besides, of which a part with nothing in it is not there. */
const partsOf = (page: ProblemPage, rowOf: (why: Thing) => Html): readonly Told[] => {
  const { thing, spots, pages, written, whys, done, hasMoreDone, measured, platforms } = page
  return [
    ...(measured !== null ? [measuredOf(page, measured)] : []),
    ...(measured === null && platforms.length > 0 ? [ranOf(page)] : []),
    ...(measured === null ? [versionsOf(page)] : []),
    ...(thing.words === undefined
      ? []
      : [
          {
            id: 'words',
            icon: 'words',
            name: 'What the error said',
            within: html`<p class="words">${withBlanks(thing.words)}</p>`,
          } as const,
        ]),
    ...(spots.length === 0 ? [] : [codeOf(page)]),
    ...(pages.length === 0 ? [] : [pagesOf(page)]),
    ...(page.wrote.length === 0
      ? []
      : [
          {
            id: 'wrote',
            icon: 'person',
            name: 'Who wrote about it',
            within: html`${wroteOf(thing.project, page.wrote)}
              <p class="quiet">They read what its repair is ended with.</p>`,
          } as const,
        ]),
    ...(page.notes.length === 0
      ? []
      : [
          {
            id: 'notes',
            icon: 'pages',
            name: 'What was written about it',
            within: notesBeside(page.notes),
          } as const,
        ]),
    ...(written.length === 0
      ? []
      : [
          {
            id: 'written',
            icon: 'lines',
            name: 'In the log lines',
            within: html`<ul>
              ${written.map(({ says, to }) => html`<li><a class="more-of" href="${to}">${says}</a></li>`)}
            </ul>`,
          } as const,
        ]),
    ...(whys.length === 0
      ? []
      : [
          {
            id: 'asked',
            icon: 'question',
            name: 'What was asked',
            within: html`<ul>
              ${whys.map(rowOf)}
            </ul>`,
          } as const,
        ]),
    ...(hasMoreDone
      ? [{ id: 'done', icon: 'done', name: 'What was done', within: storyOf(done) } as const]
      : []),
  ]
}

/** A problem on a page of its own: docs/specs/004-interface-design/pages.md, "The page of a problem". */
export const problemOf = (page: ProblemPage, rowOf: (why: Thing) => Html): Html => {
  const parts = partsOf(page, rowOf)
  return html`<article class="problem" data-state="${page.state}">
    ${stateOf(page)}
    <div class="told">
      ${page.measured === null && howBadOf(page)}${page.thing.line && largeRoundsOf(page.thing.line)}
      ${page.stages && stagesOf(page.stages)}${page.stopped && stagesOf(page.stopped, 'stopped')}
      ${parts.map(
        ({ id, icon, name, within }) =>
          html`<section aria-labelledby="${id}">
            <h2 id="${id}">${iconOf(icon)}${name}</h2>
            ${within}
          </section>`,
      )}
    </div>
  </article>`
}
