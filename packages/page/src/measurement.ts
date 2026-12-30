import type { MeasurementPage, RoundTold, Thing, Wording as Words } from '@reflex/handover'
import { Wording } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { askOf, decisionOf, measurementsOf } from './measured-parts.ts'
import { largeRoundsOf } from './rounds-line.ts'
import { Sentence } from './sentence.ts'
import { signOf, toneOf, type Sign } from './sign.ts'
import { storyOf } from './story.ts'
import { section, table } from './table.ts'

/** So many of the last rounds stand there, and the others are behind a press. */
const ROUNDS = 8

const kickOf = (sign: Sign, says: string, more: Html | false = false): Html =>
  html`<span class="kick ${toneOf(sign)}">${signOf(sign)}<span>${says}</span>${more}</span>`

const addressOf = ({ project, number }: Thing): string => `/${project}/${number}`

const idOf = (thing: Thing): Html =>
  html`<a class="id" href="${addressOf(thing)}">${Sentence.name(thing.project)}/${thing.number}</a>`

const knownOf = (known: readonly Words[]): Html =>
  html`<ul class="known">
    ${known.map((one) => html`<li>${iconOf('tally')}<span>${Sentence.plain(one)}</span></li>`)}
  </ul>`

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

const roundsPart = ({ rounds, more }: MeasurementPage): Html => {
  const older = rounds.slice(ROUNDS)
  return section(
    'rounds',
    'The last rounds',
    html`${roundsTable(rounds.slice(0, ROUNDS))}
      ${
        older.length > 0 &&
        html`<details class="fold">
          <summary>${older.length} more</summary>
          ${roundsTable(older)}
        </details>`
      }
      <p class="rest">
        ${more && html`${Wording.text(more)} `}The machine is how fast it was beside the one that
        the budget was set on.
      </p>`,
  )
}

/** One measurement, with the line of its last rounds. */
export const measurementPageOf = (page: MeasurementPage): Html => {
  const { project, says, below, state, stands, problem, known, how, line, whole, group } = page
  const { path, ask, done } = page
  return html`${kickOf(state, Sentence.capital(stands), problem !== null && idOf(problem))}
    <h1>${Sentence.plain(says)}</h1>
    <p class="below">${Sentence.plain(below)}</p>
    ${how !== null && html`<p class="rest">Measured by <code>${how}</code></p>`}
    <div class="one">
      ${largeRoundsOf(line)}
      ${
        (known.length > 0 || problem !== null || ask !== null) &&
        html`<section aria-labelledby="known">
          <h2 id="known">What is known</h2>
          ${knownOf(known)}
          ${
            problem !== null &&
            html`<div class="decision" id="problem-${problem.number}" data-state="${problem.mark}">
              ${decisionOf(problem)}
            </div>`
          }
          ${
            ask !== null &&
            html`<div class="decision" data-state="${ask.state}">${askOf(project, path, ask)}</div>`
          }
          ${
            done.length > 0 &&
            html`<details class="fold">
              <summary>What was done</summary>
              ${storyOf(done)}
            </details>`
          }
        </section>`
      }
      ${roundsPart(page)}
      <div>
        ${whole && section('whole', 'Since the first round', largeRoundsOf(whole))}
        ${group.rows.length > 0 && section('group', `Beside it, ${group.name}`, measurementsOf(project, group.rows))}
      </div>
    </div>`
}
