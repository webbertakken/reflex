import {
  Count,
  Wording,
  type DaybookPage,
  type NotesOfKindPage,
  type NotesOfProject,
  type NoteTold,
  type RepairOfDay,
} from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { markOf } from './mark.ts'
import { noteWords } from './note-words.ts'
import { Sentence } from './sentence.ts'

const nameOf = (project: string): Html =>
  html`${KnownBy.smallFace(project)}<b>${Sentence.name(project)}</b>`

/** What a note is about, each with the way there. */
const aboutOf = ({ about }: NoteTold): Html | false =>
  about.length > 0 &&
  html`<span class="about"
    >About
    ${about.map(
      ({ name, to }, nth) =>
        html`${nth > 0 && ', '}${to === null ? html`<code>${name}</code>` : html`<a href="${to}">${name}</a>`}`,
    )}</span
  >`

/** A note among others, with the way to its day. */
const shortOf = (note: NoteTold, when = note.time): Html =>
  html`<li class="note">
    <div class="says">${noteWords(note.says)}</div>
    <p class="from">
      ${nameOf(note.project)}
      <a href="${note.to}">${note.title}</a>
      <span>${when}</span>
    </p>
  </li>`

const daysOf = ({ days, earlier }: DaybookPage): Html =>
  html`<nav class="days" aria-label="Days, as high as what was written">
    <a class="earlier" href="${earlier}" aria-label="Earlier"></a>
    ${days.map(
      ({ name, number, notes, share, isIt, to }) =>
        html`<a
          href="${to}"
          ${isIt && html`aria-current="date"`}
          aria-label="${name}, ${notes}"
          title="${name}, ${notes}"
          ><svg viewBox="0 0 10 54" preserveAspectRatio="none" aria-hidden="true">
            <rect
              width="10"
              y="${54 - Math.max(3, Math.round(share * 54))}"
              height="54"
              rx="1"
            /></svg
          ><span aria-hidden="true">${number}</span></a
        >`,
    )}
  </nav>`

const headOf = (page: DaybookPage): Html => {
  const { says, below, views, view } = page
  const way = (to: typeof view, name: string) =>
    html`<a href="${views[to]}" ${view === to && html`aria-current="page"`}>${name}</a>`
  return html`<div class="day-head">
    <div>
      <h1>${Sentence.plain(says)}</h1>
      <p class="below">${Sentence.plain(below)}</p>
      <nav class="views" aria-label="How to read it">
        ${way('read', 'Every note')} ${way('kept', 'Worth keeping')}
      </nav>
    </div>
    ${daysOf(page)}
  </div>`
}

const repairOf = ({ project, number, mark, title, to, stands }: RepairOfDay): Html =>
  html`<li>
    ${markOf(mark)}
    <div>
      <a href="${to}">${title}</a>
      <p>
        ${Sentence.name(project)} <a href="/${project}/${number}">problem ${number}</a>, ${stands}
      </p>
    </div>
  </li>`

const repairsOf = (repairs: readonly RepairOfDay[]): Html | false =>
  repairs.length > 0 &&
  html`<section class="came-out" aria-labelledby="came-out">
    <h2 id="came-out">What came out</h2>
    <ul>
      ${repairs.map(repairOf)}
    </ul>
  </section>`

/** The list of a project, of which those that find no room stand behind a press. */
const listOf = ({ project, all, open, more }: NotesOfProject, chosen: NoteTold): Html => {
  const isChosen = (note: NoteTold) => note.project === chosen.project && note.key === chosen.key
  const row = (note: NoteTold) =>
    html`<li>
      <a href="${note.to}" ${isChosen(note) && html`aria-current="true"`}
        >${note.kind !== null && html`<span class="kind">${note.kind}: </span>`}${note.title}</a
      >
    </li>`
  return html`<section aria-label="${Count.of(all, 'note')}">
    <p class="from">${nameOf(project)}<span>${Count.inDigits(all)}</span></p>
    <ul>
      ${open.map(row)}
    </ul>
    ${
      more.length > 0 &&
      html`<details ${more.some(isChosen) && html`open`}>
        <summary>${Count.inDigits(more.length)} more</summary>
        <ul>
          ${more.map(row)}
        </ul>
      </details>`
    }
  </section>`
}

const contentsOf = ({ projects, openProjects }: DaybookPage, chosen: NoteTold): Html => {
  const others = projects.slice(openProjects)
  const many = others.reduce((sum, { all }) => sum + all, 0)
  return html`<nav class="contents" aria-label="The notes of this day">
    ${projects.slice(0, openProjects).map((one) => listOf(one, chosen))}
    ${
      others.length > 0 &&
      html`<details ${others.some(({ project }) => project === chosen.project) && html`open`}>
        <summary>
          ${Count.of(many, 'note')} on ${Count.ofInWords(others.length, 'other project')}
        </summary>
        ${others.map((one) => listOf(one, chosen))}
      </details>`
    }
  </nav>`
}

const turnTo = (note: NoteTold | null, name: string, rel: 'prev' | 'next'): Html | false =>
  note !== null &&
  html`<a href="${note.to}" rel="${rel}" id="to-${rel}"
    ><span>${name}</span><b>${note.title}</b></a
  >`

/** The note that stands open, large, with what Reflex counted of what it tells. */
const leafOf = ({ note, before, after, repairs }: NonNullable<DaybookPage['chosen']>): Html =>
  html`<article class="leaf" id="note">
    <h2>${note.title}</h2>
    <p class="from">
      ${nameOf(note.project)}
      <span>${note.kind !== null && html`${note.kind}, `}${note.time}, by ${note.by}</span>
      ${aboutOf(note)}
    </p>
    ${note.rest !== '' && html`<div class="says">${noteWords(note.rest)}</div>`}
    ${
      repairs.length > 0 &&
      html`<ul class="tie">
        ${repairs.map(
          ({ project, number, mark, stands }) =>
            html`<li>
              ${markOf(mark)}<span
                ><a href="/${project}/${number}">Problem ${number}</a>: its repair
                ${mark === 'said' ? html`came ${stands}` : mark === 'proven' ? 'is proven' : stands}.</span
              >
            </li>`,
        )}
      </ul>`
    }
    ${
      note.canBeTakenBack &&
      html`<form class="take-back" method="post" action="/${note.project}/notes/${note.key}">
        <button class="choice" name="does" value="undo">Take it back</button>
      </form>`
    }
    <nav class="turn" aria-label="The notes beside this one">
      ${turnTo(before, 'Above it', 'prev')}${turnTo(after, 'Below it', 'next')}
    </nav>
  </article>`

const KINDS = [
  ['', 'What you did or found'],
  ['lesson', 'A lesson'],
  ['idea', 'An idea'],
  ['left', 'Left undone'],
] as const

const writeOf = (project: string): Html =>
  html`<details class="write">
    <summary class="choice">Write a note</summary>
    <form method="post" action="/${project}/notes">
      <label for="says">Your note, which everybody in this account can read</label>
      <textarea id="says" name="says" rows="4" maxlength="4000" required></textarea>
      <label for="kind">What it is</label>
      <select id="kind" name="kind">
        ${KINDS.map(([value, name]) => html`<option value="${value}">${name}</option>`)}
      </select>
      <button class="choice">Keep it</button>
    </form>
  </details>`

const keptOf = ({ kept, repairs, projects, project }: DaybookPage): Html =>
  html`<div class="two">
    <div>
      ${
        kept.length === 0 &&
        html`<p class="quiet">
          None of these notes is a lesson, an idea or something left undone. Whoever writes one says
          so with
          <code>--kind</code>.
        </p>`
      }
      ${kept.map(
        ({ name, notes }, nth) =>
          html`<section class="${nth === 0 ? 'large' : 'mid'}" aria-label="${name}">
            <h2>${name}</h2>
            <ul>
              ${notes.map((note) => shortOf(note))}
            </ul>
          </section>`,
      )}
      <p class="lists">
        <a href="${project === null ? '/_' : `/${project}`}/days/lessons"
          >The lessons of every day</a
        >
      </p>
    </div>
    <div>
      ${repairsOf(repairs)}
      ${
        projects.length > 0 &&
        html`<section class="by-project" aria-labelledby="by-project">
          <h2 id="by-project">All notes, by project</h2>
          <ul>
            ${projects.map(
              ({ project: its, all, open }) =>
                html`<li>
                  <a href="${open[0]?.to}">${nameOf(its)}</a><span>${Count.inDigits(all)}</span>
                </li>`,
            )}
          </ul>
        </section>`
      }
    </div>
  </div>`

const readOf = (page: DaybookPage): Html => {
  const { chosen, repairs } = page
  return chosen === null
    ? html`${repairsOf(repairs)}`
    : html`<div class="book">${contentsOf(page, chosen.note)}${leafOf(chosen)}</div>`
}

const silentOf = (projects: readonly string[]): readonly Html[] =>
  projects.map((project) => html`<p class="silent">${Sentence.name(project)} did not answer.</p>`)

/** A day of the daybook: docs/specs/017-daybook/daybook.md, "The page of a day". */
export const daybookOf = (page: DaybookPage): Html =>
  html`${headOf(page)}${page.mayWrite && page.project !== null && writeOf(page.project)}${
    page.view === 'kept' ? keptOf(page) : readOf(page)
  }${silentOf(page.silent)}`

/** Every note of one kind. */
export const notesOf = ({ says, others, notes, older, silent }: NotesOfKindPage): Html =>
  html`<h1>${Wording.text(says)}</h1>
    <nav class="views" aria-label="Kinds">
      ${others.map(({ name, to, isIt }) => html`<a href="${to}" ${isIt && html`aria-current="page"`}>${name}</a>`)}
    </nav>
    <section class="mid of-kind" aria-label="Notes">
      <ul>
        ${notes.map((note) => shortOf(note, `${note.day}, ${note.time}`))}
      </ul>
    </section>
    ${older !== null && html`<p class="older"><a href="${older}">Older ones</a></p>`}
    ${silentOf(silent)}`

/** What was written about something, where that stands: docs/specs/017-daybook/daybook.md, "Beside a signal". */
export const notesBeside = (notes: readonly NoteTold[]): Html =>
  html`<ul class="beside-notes">
    ${notes.map(
      (note) =>
        html`<li>
          <h3>${note.title}</h3>
          ${note.rest !== '' && noteWords(note.rest)}
          <p class="quiet">
            ${note.day}, ${note.time}. <a href="${note.to}">The daybook of that day</a>
          </p>
        </li>`,
    )}
  </ul>`

/** The same below a page that has no place for it. */
export const notesBelow = (notes: readonly NoteTold[]): Html | false =>
  notes.length > 0 &&
  html`<section class="below-it" aria-labelledby="notes">
    <h2 id="notes">What was written about it</h2>
    ${notesBeside(notes)}
  </section>`
