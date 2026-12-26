import { Wording, type ProblemPage, type Thing } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { dots } from './dots.ts'
import { html, type Html } from './html.ts'
import { markOf } from './mark.ts'
import { Sentence, withBlanks } from './sentence.ts'
import { storyOf } from './story.ts'
import { section, table } from './table.ts'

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
  const { done, whys, versions, moreVersions, platforms, spots, pages, morePages } = page
  return html`<article class="problem">
    ${headOf(page)}
    <div class="side">
      <div>
        ${section('done', 'What was done', storyOf(done))}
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
        ${
          spots.length > 0 &&
          section(
            'spots',
            'Where in the code',
            table(
              ['Line', 'Version', 'Errors'],
              spots.map(({ name, version, errors }) => ({
                name: html`<code>${name}</code>`,
                cells: [html`<code>${version}</code>`, errors],
              })),
            ),
          )
        }
        ${
          pages.length > 0 &&
          section(
            'pages',
            'On which pages',
            html`${table(
              ['Page', 'Errors'],
              pages.map(({ name, errors }) => ({
                name: html`<code>${name}</code>`,
                cells: [errors],
              })),
            )}${morePages && html`<p class="more">${Wording.text(morePages)}</p>`}`,
          )
        }
        ${section(
          'versions',
          'Where it came',
          html`${table(
            ['Version', 'Came out', 'Runs', 'Errors'],
            versions.map(({ name, cameOut, runs, errors }) => ({
              name: html`<code>${name}</code>`,
              cells: [cameOut, runs, errors],
            })),
          )}${moreVersions && html`<p class="more">${Wording.text(moreVersions)}</p>`}`,
        )}
        ${
          platforms.length > 0 &&
          section(
            'platforms',
            'What it ran on',
            table(
              ['Platform', 'Errors'],
              platforms.map(({ name, errors }) => ({
                name: html`<code>${name}</code>`,
                cells: [errors],
              })),
            ),
          )
        }
      </div>
    </div>
  </article>`
}
