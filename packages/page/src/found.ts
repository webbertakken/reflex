import {
  Count,
  Wording,
  type FindPage,
  type FoundEvent,
  type FoundKind,
  type Thing,
} from '@reflex/handover'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
import { markOf } from './mark.ts'
import { marked } from './marked.ts'
import { Sentence } from './sentence.ts'

type Asked = Readonly<Record<string, string>>

/** The field to find by, which works without a script as well. */
export const fieldOf = (value: string, asked: Asked): Html => {
  const others = Object.entries(asked).filter(
    ([name]) => !['find', 'as', 'kind', 'in'].includes(name),
  )
  return html`<form class="find" role="search" action="/">
    ${others.map(([name, one]) => html`<input type="hidden" name="${name}" value="${one}" />`)}
    <label class="vh" for="find">Find a project, a page or a problem</label>
    <input
      id="find"
      name="find"
      type="search"
      value="${value}"
      maxlength="200"
      autocomplete="off"
      spellcheck="false"
      placeholder="harbour, timetable, disk full"
    />
    <button class="choice">Find</button>
  </form>`
}

const PLURAL = {
  projects: 'Projects',
  pages: 'Pages',
  problems: 'Problems',
  events: 'What happened',
  measurements: 'Measured',
  notes: 'In the daybook',
} as const satisfies Record<FoundKind, string>

const drawn = (path: Html): Html =>
  html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">${path}</svg>`

/** Each kind has a shape of its own, so that it is known before it is read. */
const SHAPES = {
  page: drawn(html`<path d="M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3M6 8h4M6 11h4" />`),
  event: drawn(html`<path d="M1 8h3l2-5 4 10 2-5h3" />`),
  group: drawn(html`<path d="M2 14V9M6 14V3M10 14V6M14 14v-3" />`),
  timing: drawn(html`<circle cx="8" cy="8" r="6" /><path d="M8 4.5V8l2.5 1.5" />`),
  note: drawn(html`<path d="M3.5 1.5h9v13h-9zM6 1.5v13M8.5 5h2M8.5 8h2" />`),
  measurement: drawn(html`<path d="M1.5 5h13v6h-13zM4.5 5v3M8 5v3M11.5 5v3" />`),
} as const satisfies Record<FoundEvent['is'], Html>

const hit = (shape: Html, name: Html, below: Html | false, of: Html | false = false): Html =>
  html`<li class="hit">
    ${shape}
    <div>
      <h3>${name}</h3>
      ${below && html`<p>${below}</p>`}
    </div>
    ${of && html`<p class="of-it">${of}</p>`}
  </li>`

const inIt = (project: string): Html => html`${KnownBy.smallFace(project)}${Sentence.name(project)}`

const eventOf =
  (words: readonly string[]) =>
  ({ project, at, is, name, words: own, says }: FoundEvent): Html =>
    hit(
      SHAPES[is],
      html`<a href="/${at}">${marked(name, words)}</a>`,
      html`${inIt(project)}${own !== null && html` <code>${marked(own, words)}</code>`}`,
      html`${Wording.text(says)}`,
    )

const problemOf =
  (words: readonly string[]) =>
  ({ project, number, mark, presses, says, counted }: Thing): Html => {
    const canWait = mark === 'needs a person' && presses !== true
    const word = mark === 'needs a person' ? 'Needs you' : Sentence.capital(mark)
    return hit(
      markOf(mark, canWait),
      html`<a href="/${project}/${number}">${marked(Wording.text(says), words)}</a>`,
      html`${inIt(project)} problem
      ${marked(String(number), words)}${counted && html`. ${Wording.text(counted)}`}`,
      html`${canWait ? 'Can wait' : word}`,
    )
  }

const choice = (to: string, isIt: boolean, name: Html | string): Html =>
  html`<a href="${to}" ${isIt && html`aria-current="true"`}>${name}</a>`

/** What was found: docs/specs/004-interface-design/parts.md, "Find". */
export const foundOf = (page: FindPage, setting: Asked): Html => {
  const { asked, words, says, isNearly, projects, kinds, within, silent } = page
  const { kind: chosen, project: only } = asked
  const at = (kind: FoundKind | null, project: string | null): string => {
    const { kind: _, in: __, as: ___, ...others } = setting
    const query = { ...others, ...(kind && { kind }), ...(project && { in: project }) }
    return `/?${new URLSearchParams(query)}`
  }
  const rows = {
    projects: projects.map(({ project, says: last, ways }) =>
      hit(
        KnownBy.face(project),
        html`<a href="/${project}">${Sentence.name(project)}</a>`,
        html`${Wording.text(last)}`,
        ways.length > 0 &&
          html`<span class="into"
            >${ways.map(({ name, to }) => html`<a href="${to}">${name}</a>`)}</span
          >`,
      ),
    ),
    pages: page.pages.map(eventOf(words)),
    problems: page.problems.map(problemOf(words)),
    events: page.events.map(eventOf(words)),
    measurements: page.measurements.map(eventOf(words)),
    notes: page.notes.map(eventOf(words)),
  } as const satisfies Record<FoundKind, readonly Html[]>
  const partOf = ({ kind, all }: FindPage['kinds'][number]): Html | false =>
    rows[kind].length > 0 &&
    html`<section aria-label="${PLURAL[kind]}">
      <h2>${PLURAL[kind]}</h2>
      <ul>
        ${rows[kind]}
      </ul>
      ${
        all > rows[kind].length &&
        (chosen === kind
          ? html`<p class="more">
              ${Count.inDigits(all - rows[kind].length)} more. Add a word to the ones above.
            </p>`
          : html`<a class="more-of" href="${at(kind, only)}"
              >${Count.inDigits(all - rows[kind].length)} more</a
            >`)
      }
    </section>`

  return html`<h1>${Wording.text(says)}</h1>
    ${fieldOf(asked.words, setting)}
    <div class="found">
      ${
        (kinds.length > 1 || chosen !== null) &&
        html`<nav class="sift" aria-label="Kinds">
          ${choice(at(null, only), chosen === null, 'Everything')}
          ${kinds.map(({ kind }) => choice(at(kind, only), chosen === kind, PLURAL[kind]))}
        </nav>`
      }
      ${
        words.length > 0 &&
        (within.length > 1 || only !== null) &&
        html`<nav class="sift" aria-label="Projects">
          ${choice(at(chosen, null), only === null, 'All projects')}
          ${within.map((project) => choice(at(chosen, project), only === project, inIt(project)))}
        </nav>`
      }
      ${
        isNearly &&
        projects.length > 0 &&
        html`<section aria-label="Did you mean">
          <h2>Did you mean?</h2>
          <ul>
            ${rows.projects}
          </ul>
        </section>`
      }
      ${kinds.map(partOf)} ${silent.map((one) => html`<p class="silent">${Wording.text(one)}</p>`)}
    </div>`
}
