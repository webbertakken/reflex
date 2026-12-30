import {
  MeasuredRow,
  type MeasuredGroup,
  type MeasuredPage,
  type MeasuredTurned,
  type MeasuredWell,
} from '@reflex/handover'
import { awaitedOf } from './awaited.ts'
import { html, type Html } from './html.ts'
import { askOf, decisionOf, measurementsOf, muchOf } from './measured-parts.ts'
import { largeRoundsOf, lowRoundsOf } from './rounds-line.ts'
import { Sentence } from './sentence.ts'
import { signOf } from './sign.ts'

/** So many commands stand there, for a product may have one for each of its pages. */
const COMMANDS = 3

const idOf = ({ problem, path }: MeasuredRow): string =>
  problem === null ? `measured-${path}` : `problem-${problem.number}`

/** What Later leads to after the last of them. */
const ALL = 'all-measured'

type Place = { readonly project: string; readonly isFirst: boolean; readonly next: string }

const thingOf = (row: MeasuredRow, { project, isFirst, next }: Place): Html => {
  const { name, worst, path, state, says, means, line, problem, ask } = row
  const isToDecide = problem !== null || ask !== null
  return html`<li
    class="thing-of${isFirst && ' first'}${isToDecide && ' decision'}"
    id="${idOf(row)}"
  >
    <div class="what">
      <h3>
        ${signOf(state)}<a href="/${project}/measured/${path}">${name}</a>${
          problem !== null &&
          html`<a class="id" href="/${project}/${problem.number}">problem ${problem.number}</a>`
        }
      </h3>
      <p>${Sentence.plain(says)}</p>
      <p class="small">${isFirst && means}<span>${worst}</span></p>
    </div>
    ${muchOf(row)}
    <div class="shows">${isFirst ? largeRoundsOf(line) : lowRoundsOf(line)}</div>
    ${
      isToDecide &&
      html`<div class="to-do">
        ${problem !== null ? decisionOf(problem, next) : ask && askOf(project, path, ask, next)}
      </div>`
    }
  </li>`
}

const rowsOf = ({ project, rows }: MeasuredPage): readonly (Html | null)[] =>
  MeasuredRow.whatToDo.map((what) => {
    const those = rows.flatMap((row, nth) => (row.what === what ? [{ row, nth }] : []))
    if (those.length === 0) return null
    const name = what.replace(' ', '-')
    return html`<section class="${what === 'decide' ? 'yours' : 'turn'}" aria-labelledby="${name}">
      <h2 id="${name}">${MeasuredRow.heads[what]}</h2>
      <ul>
        ${those.map(({ row, nth }) =>
          thingOf(row, {
            project,
            isFirst: nth === 0,
            next: rows.slice(nth + 1, nth + 2).map(idOf)[0] ?? ALL,
          }),
        )}
      </ul>
    </section>`
  })

const wellOf = (project: string, { says, rows, more }: MeasuredWell, isOld: boolean): Html =>
  html`<section class="turn well" aria-labelledby="well">
    <h2 id="well">${signOf(isOld ? 'kept' : 'back')}${says}</h2>
    ${measurementsOf(project, rows)}${more !== null && html`<p class="small">${more}</p>`}
  </section>`

const turnedOf = (project: string, turned: readonly MeasuredTurned[]): Html =>
  html`<section class="turn" aria-labelledby="turned">
    <h2 id="turned">What changed besides</h2>
    <ul class="turned">
      ${turned.map(
        ({ mark, name, path, says }) =>
          html`<li>
            ${signOf(mark)}
            <p><a href="/${project}/measured/${path}">${name}</a> ${Sentence.plain(says)}</p>
          </li>`,
      )}
    </ul>
  </section>`

const groupOf = (project: string, { name, state, verdict, rows }: MeasuredGroup): Html =>
  html`<section>
    <h3>${signOf(state)}${name} <small>${verdict}</small></h3>
    ${measurementsOf(project, rows)}
  </section>`

const againOf = (again: readonly string[]): Html => {
  const more = again.length - COMMANDS
  return html`<p>An agent measures it again with this, and sends what came of it:</p>
    <ul>
      ${again.slice(0, COMMANDS).map((one) => html`<li><code>${one}</code></li>`)}
      ${more > 0 && html`<li>and ${more} more, each beside its measurement.</li>`}
    </ul>`
}

/** What is measured in a project, by what somebody does about it: docs/specs/015-measurements/measurements.md. */
export const measuredPageOf = (page: MeasuredPage): Html => {
  const { project, awaits, says, below, isOld, well, turned, groups, how, again } = page
  const many = groups.reduce((all, { rows }) => all + rows.length, 0)
  return html`<h1>${Sentence.plain(says)}</h1>
    <p class="below">${Sentence.plain(below)}</p>
    ${awaits && awaitedOf(awaits)}
    <div class="${isOld ? 'measured old' : 'measured'}">
      ${isOld && again.length > 0 && html`<div class="again">${againOf(again)}</div>`}
      ${rowsOf(page)} ${well && wellOf(project, well, isOld)}
      ${turned.length > 0 && turnedOf(project, turned)}
      ${
        groups.length > 0 &&
        html`<details class="fold" id="${ALL}" ${groups.length === 1 && html`open`}>
          <summary>${many === 1 ? 'The one measurement' : `All ${many} measurements`}</summary>
          <div class="groups">${groups.map((group) => groupOf(project, group))}</div>
        </details>`
      }
      ${
        how !== null &&
        html`<details class="fold">
          <summary>How it is measured</summary>
          <p>${Sentence.plain(how)}</p>
          ${!isOld && again.length > 0 && againOf(again)}
        </details>`
      }
    </div>`
}
