import { Wording, type ProblemPage, type Thing } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { dots } from './dots.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { Sentence, withBlanks } from './sentence.ts'

const section = (id: string, name: string, within: Html): Html =>
  html`<section aria-labelledby="${id}">
    <h2 id="${id}">${name}</h2>
    ${within}
  </section>`

const table = (heads: readonly string[], rows: readonly (readonly string[])[]): Html =>
  html`<table>
    <thead>
      <tr>
        ${heads.map((head) => html`<th scope="col">${head}</th>`)}
      </tr>
    </thead>
    <tbody>
      ${rows.map(
        ([name, ...counts]) =>
          html`<tr>
            <th scope="row"><code>${name}</code></th>
            ${counts.map((count) => html`<td>${count}</td>`)}
          </tr>`,
      )}
    </tbody>
  </table>`

/** What it is, where it stands, and what can be done. */
const headOf = ({ thing, where }: ProblemPage): Html => {
  const { product, number, mark, says, stands, words, counted, chart, said, withoutYou } = thing
  const address = `/${product}/${number}`
  const choices = thing.choices?.filter(({ asks }) => asks !== null) ?? []
  const first = mark === 'needs a person' || mark === 'failed' ? 'first' : ''
  return html`<h1>${markOf(mark)}${Sentence.plain(says)}</h1>
    <p class="below">
      ${product} <span class="id">${number}</span>. ${Sentence.of(stands, address)}
    </p>
    ${said && markedOf(said)}
    <div class="about">
      <div>
        ${words !== undefined && html`<p class="words">${withBlanks(words)}</p>`}
        <p class="quiet">${Sentence.of(counted, address)} ${Sentence.plain(where)}</p>
        ${
          withoutYou &&
          html`<p class="quiet"><b>Without you:</b> ${Sentence.of(withoutYou, address)}</p>`
        }
        ${choices.length > 0 && formsOf(choices, { to: address, first, next: '' })}
      </div>
      ${chart && html`<div class="chart">${dots(chart, 'large', chart.from + 86_400_000)}</div>`}
    </div>`
}

/** A problem on a page of its own: docs/specs/004-interface-design/pages.md, "The page of a problem". */
export const problemOf = (page: ProblemPage, rowOf: (why: Thing) => Html): Html => {
  const { done, whys, versions, moreVersions, platforms } = page
  const story = done.map(
    ({ at, says, said }) =>
      html`<li>
        <span class="faint">${at}</span>
        <div>
          <p>${Sentence.plain(says)}</p>
          ${said !== undefined && html`<p class="quiet"><q>${said}</q></p>`}
        </div>
      </li>`,
  )

  return html`<article class="problem">
    ${headOf(page)}
    <div class="side">
      <div>
        ${section(
          'done',
          'What was done',
          html`<ol class="story">
            ${story}
          </ol>`,
        )}
        ${
          whys.length > 0 &&
          section(
            'asked',
            'What was asked',
            html`<ul>
              ${whys.map(rowOf)}
            </ul>`,
          )
        }
      </div>
      <div>
        ${section(
          'versions',
          'Where it came',
          html`${table(
            ['Version', 'Came out', 'Runs', 'Errors'],
            versions.map(({ name, cameOut, runs, errors }) => [name, cameOut, runs, errors]),
          )}${moreVersions && html`<p class="more">${Wording.text(moreVersions)}</p>`}`,
        )}
        ${
          platforms.length > 0 &&
          section(
            'platforms',
            'What it ran on',
            table(
              ['Platform', 'Errors'],
              platforms.map(({ name, errors }) => [name, errors]),
            ),
          )
        }
      </div>
    </div>
  </article>`
}
