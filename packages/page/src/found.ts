import { Wording, type FindPage, type Thing } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'

type Asked = Readonly<Record<string, string>>

/** The field to find by, which works without a script as well. */
const fieldOf = (value: string, asked: Asked): Html => {
  const others = Object.entries(asked).filter(([name]) => name !== 'find' && name !== 'as')
  return html`<form class="find" role="search" action="/">
    ${others.map(([name, one]) => html`<input type="hidden" name="${name}" value="${one}" />`)}
    <label class="vh" for="find">Find a project, a problem or an event</label>
    <input
      id="find"
      name="find"
      type="search"
      value="${value}"
      maxlength="200"
      autocomplete="off"
      spellcheck="false"
      placeholder="harbour disk, 51, end badly"
    />
    <button class="choice">Find</button>
  </form>`
}

const rowOf = (address: string, name: Html | string, says: Html): Html =>
  html`<li class="row plain">
    <div>
      <h3><a href="/${address}">${name}</a></h3>
      <p>${says}</p>
    </div>
  </li>`

const listOf = (name: string, rows: readonly Html[]): Html | false =>
  rows.length > 0 &&
  html`<section aria-label="${name}">
    <h2>${name}</h2>
    <ul>
      ${rows}
    </ul>
  </section>`

/** What was found: docs/specs/004-interface-design/parts.md, "Find". */
export const foundOf = (
  { asked: words, says, projects, problems, events, more, silent }: FindPage,
  asked: Asked,
  problemOf: (problem: Thing) => Html,
): Html =>
  html`<h1>${Wording.text(says)}</h1>
    ${fieldOf(words, asked)}
    <div class="found">
      ${listOf(
        'Projects',
        projects.map(({ project, says: last }) =>
          rowOf(project, Sentence.name(project), html`${Wording.text(last)}`),
        ),
      )}
      ${listOf('Problems', problems.map(problemOf))}
      ${listOf(
        'Events',
        events.map(({ project, at, name, says: its }) =>
          rowOf(at, name, html`${Sentence.name(project)}. ${Sentence.plain(its)}`),
        ),
      )}
      ${more && html`<p class="more">${Wording.text(more)}</p>`}
      ${silent.map((one) => html`<p class="silent">${Wording.text(one)}</p>`)}
    </div>`
