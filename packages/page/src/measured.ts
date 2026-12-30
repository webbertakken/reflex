import type {
  MeasuredGroup,
  MeasuredPage,
  MeasuredRow,
  MeasuredTurned,
  MeasuredWell,
  WhatToDo,
} from '@reflex/handover'
import { html, type Html } from './html.ts'
import { askOf, decisionOf, measurementsOf } from './measured-parts.ts'
import { largeRoundsOf } from './rounds-line.ts'
import { allOnRuler, rulerOf } from './ruler.ts'
import { Sentence } from './sentence.ts'
import { signOf } from './sign.ts'

const HEADS = {
  decide: 'Decide',
  'in hand': 'Agents are on it',
  leave: 'Leave it for now',
} as const satisfies Record<WhatToDo, string>

/** So many commands stand there, for a product may have one for each of its pages. */
const COMMANDS = 3

/** A number large, with its unit beside it. */
const muchOf = ({ is, times, state }: MeasuredRow): Html => {
  const unit = is.replace(/^\D*[\d.,]+/, '')
  const number = is.slice(0, is.length - unit.length)
  return html`<p class="much ${state === 'over' && 'bad'}">
    <b>${number}${unit !== '' && html`<small>${unit}</small>`}</b
    >${times && html`<span>${times}</span>`}
  </p>`
}

const thingOf = (project: string, row: MeasuredRow, isFirst: boolean): Html => {
  const { name, worst, path, state, says, means, ruler, budget, line, problem, ask, follows } = row
  const isToDecide = problem !== null || ask !== null
  const id = problem === null ? `measured-${path}` : `problem-${problem.number}`
  return html`<li class="thing-of${isFirst && ' first'}${isToDecide && ' decision'}" id="${id}">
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
    <div class="shows">
      ${ruler !== null && budget !== null && rulerOf(ruler, budget)}${
        isFirst &&
        ruler !== null &&
        html`<p class="small">Each stroke is one of the last rounds.</p>`
      }
    </div>
    ${
      isToDecide &&
      html`<div class="to-do">
        ${problem !== null ? decisionOf(problem) : ask && askOf(project, path, ask)}${
          follows !== null && html`<p class="small">${Sentence.plain(follows)}</p>`
        }
      </div>`
    }
    ${isFirst && html`<div class="past">${largeRoundsOf(line)}</div>`}
  </li>`
}

const rowsOf = ({ project, rows }: MeasuredPage): readonly (Html | null)[] =>
  (['decide', 'in hand', 'leave'] as const).map((what) => {
    const those = rows.filter((row) => row.what === what)
    if (those.length === 0) return null
    const name = what.replace(' ', '-')
    return html`<section class="${what === 'decide' ? 'yours' : 'turn'}" aria-labelledby="${name}">
      <h2 id="${name}">${HEADS[what]}</h2>
      <ul>
        ${those.map((row) => thingOf(project, row, row === rows[0]))}
      </ul>
    </section>`
  })

const wellOf = ({ says, nearest, places, names }: MeasuredWell, isOld: boolean): Html =>
  html`<section class="turn well" aria-labelledby="well">
    <div class="thing-of">
      <div class="what">
        <h2 id="well">${signOf(isOld ? 'kept' : 'back')}${says}</h2>
        <p>${names.join(' · ')}</p>
      </div>
      ${
        places.length > 0 &&
        html`<div class="shows">
          ${allOnRuler(places)}${nearest !== null && html`<p class="small">${Sentence.plain(nearest)}</p>`}
        </div>`
      }
    </div>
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
  const { project, says, below, isOld, well, turned, groups, how, again } = page
  const many = groups.reduce((all, { rows }) => all + rows.length, 0)
  return html`<h1>${Sentence.plain(says)}</h1>
    <p class="below">${Sentence.plain(below)}</p>
    <div class="${isOld ? 'measured old' : 'measured'}">
      ${isOld && again.length > 0 && html`<div class="again">${againOf(again)}</div>`}
      ${rowsOf(page)} ${well && wellOf(well, isOld)}
      ${turned.length > 0 && turnedOf(project, turned)}
      ${
        groups.length > 0 &&
        html`<details class="fold" ${groups.length === 1 && html`open`}>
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
