import { Wording, type MeasuredStep, type MeasurementPage, type RoundTold } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { askOf, decisionOf, measurementsOf, muchOf } from './measured-parts.ts'
import { largeRoundsOf } from './rounds-line.ts'
import { rulerOf } from './ruler.ts'
import { Sentence } from './sentence.ts'
import { storyOf } from './story.ts'
import { table } from './table.ts'

const HEADS = ['Round', 'Commit', 'Value', 'Machine'] as const

/** Rounds as a table, the newest first. */
export const roundsTable = (rounds: readonly RoundTold[]): Html =>
  table(
    HEADS,
    rounds.map(({ at, commit, is, isOver, isPushed, machine, link }) => ({
      name: link === null ? at : html`<a href="${link}">${at}</a>`,
      cells: [
        html`<code>${commit}</code>${!isPushed && html`<small>not pushed</small>`}`,
        isOver ? html`<b class="bad">${is}<span class="vh">, over</span></b>` : html`${is}`,
        machine ?? '',
      ],
    })),
  )

/** What it was, one stretch after the other, so that a number says whether it is good for this one. */
const stepsOf = (steps: readonly MeasuredStep[]): Html =>
  html`<ol class="stretches">
    ${steps.map(
      ({ since, is, isOver }) =>
        html`<li><b class="${isOver && 'bad'}">${is}</b><span>since ${since}</span></li>`,
    )}
  </ol>`

const topOf = (page: MeasurementPage): Html | null => {
  const { project, path, near, problem, ask, follows } = page
  if (near === null) return null
  const mark = problem?.mark ?? ask?.state
  const isToDecide = mark === 'needs a person' || mark === 'failed'
  const has = problem !== null || ask !== null
  return html`<div class="${isToDecide ? 'yours' : 'turn'}">
    <div class="alone">
      <div>
        ${muchOf(near)}${near.ruler !== null && near.budget !== null && rulerOf(near.ruler, near.budget)}${
          near.ruler !== null &&
          near.ruler.rounds.length > 0 &&
          html`<p class="small">Each stroke is one of the last rounds.</p>`
        }
      </div>
      ${
        has &&
        html`<div class="decision" id="to-do" data-state="${mark}">
          ${isToDecide && html`<h2>Decide</h2>`}
          ${problem !== null && decisionOf(problem)}${ask !== null && askOf(project, path, ask)}${
            follows !== null && html`<p class="small">${Sentence.plain(follows)}</p>`
          }${
            problem !== null &&
            html`<p class="small">
              <a href="/${project}/${problem.number}">All of problem ${problem.number}</a>
            </p>`
          }
        </div>`
      }
    </div>
  </div>`
}

const roundsPart = ({ rounds, more, how, range }: MeasurementPage): Html =>
  html`<details class="fold">
    <summary>Each round, and how it is measured</summary>
    ${how !== null && html`<p>An agent measures it again with <code>${how}</code></p>`}
    ${range !== null && html`<p>The commits before it began: <code>git log --oneline ${range}</code></p>`}
    ${roundsTable(rounds)}
    <p class="small">
      ${more && html`${Wording.text(more)} `}The machine is how fast it was beside the one that the
      budget was set on.
    </p>
  </details>`

/** One measurement: what it is, whether that is good, since when, and what can be done. */
export const measurementPageOf = (page: MeasurementPage): Html => {
  const { project, says, below, near, known, line, whole, group, steps, done } = page
  return html`<h1>${Sentence.plain(says)}</h1>
    <p class="below">${Sentence.plain(below)}</p>
    <div class="measured">
      ${topOf(page)}
      <section class="turn" aria-labelledby="went">
        <h2 id="went">How it went</h2>
        ${steps.length > 1 && stepsOf(steps)} ${largeRoundsOf(whole ?? line)}
        ${
          near !== null &&
          known.length > 0 &&
          html`<ul class="is-known">
            ${known.map((one) => html`<li>${Sentence.plain(one)}</li>`)}
          </ul>`
        }
      </section>
      ${
        group.rows.length > 0 &&
        html`<section class="turn" aria-labelledby="beside">
          <h2 id="beside">The others of ${group.name}</h2>
          ${measurementsOf(project, group.rows)}
        </section>`
      }
      ${
        done.length > 0 &&
        html`<details class="fold">
          <summary>What was done</summary>
          ${storyOf(done)}
        </details>`
      }
      ${roundsPart(page)}
    </div>`
}
