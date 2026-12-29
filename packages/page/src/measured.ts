import {
  Wording,
  type MeasuredAsk,
  type MeasuredGroup,
  type MeasuredLead,
  type MeasuredPage,
  type MeasuredToLook,
  type MeasurementPage,
  type MeasurementRow,
  type RoundTold,
  type Thing,
} from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { iconOf } from './icons.ts'
import { largeRoundsOf, roundsOf } from './rounds-line.ts'
import { Sentence } from './sentence.ts'
import { signOf, toneOf, type Sign } from './sign.ts'
import { storyOf } from './story.ts'
import { section, table } from './table.ts'

/** So many things to look at stand there with their line, and the others are behind a press. */
const BESIDE = 6

/** So many groups stand there whatever they have to say. */
const IN_SIGHT = 12

/** So many of the last rounds stand there, and the others are behind a press. */
const ROUNDS = 8

const kickOf = (sign: Sign, says: string, more: Html | false = false): Html =>
  html`<span class="kick ${toneOf(sign)}">${signOf(sign)}<span>${says}</span>${more}</span>`

const KICKS = {
  over: 'Over its budget',
  'too close': 'Too close to tell',
  'over once': 'Over once',
  worse: 'Got worse',
  moved: 'Moved',
  better: 'Got better',
  back: 'Back within its budget',
} as const satisfies Record<MeasuredToLook['mark'], string>

const addressOf = ({ project, number }: Thing): string => `/${project}/${number}`

const idOf = (thing: Thing): Html =>
  html`<a class="id" href="${addressOf(thing)}">${Sentence.name(thing.project)}/${thing.number}</a>`

/** Where a problem stands, and what can be done about it. What somebody does here shows the page anew. */
const decisionOf = (thing: Thing): Html => {
  const choices = thing.choices?.filter(({ asks }) => asks !== null) ?? []
  // The buttons say by themselves that it waits for this person.
  const stands = thing.mark === 'needs a person' && !thing.said ? undefined : thing.stands
  return html`${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}
  ${thing.said && markedOf(thing.said)}
  ${
    thing.withoutYou &&
    html`<p class="quiet"><b>Without you:</b> ${Sentence.plain(thing.withoutYou)}</p>`
  }
  ${
    choices.length > 0 &&
    formsOf(choices, {
      to: addressOf(thing),
      first: thing.mark === 'needs a person' || thing.mark === 'failed' ? 'first' : '',
      next: '',
    })
  }`
}

/** What can be decided about a measurement, or what came of that. */
const askOf = (
  project: string,
  path: string,
  { state, stands, said, choices }: MeasuredAsk,
): Html =>
  html`${stands && html`<p class="quiet">${Sentence.plain(stands)}</p>`}${said && markedOf(said)}${
    choices.length > 0 &&
    formsOf(choices, {
      to: `/${project}/measured/${path}`,
      first: state === 'needs a person' ? 'first' : '',
      next: '',
    })
  }`

const knownOf = (known: readonly Wording[]): Html =>
  html`<ul class="known">
    ${known.map((one) => html`<li>${iconOf('tally')}<span>${Sentence.plain(one)}</span></li>`)}
  </ul>`

/** A number large, with its unit beside it. */
const hugeOf = (is: string): Html => {
  const [number, ...unit] = is.split(' ')
  return html`<p class="huge bad">
    ${number}${unit.length > 0 && html` <small>${unit.join(' ')}</small>`}
  </p>`
}

const leadOf = (project: string, { thing, worst, known }: MeasuredLead): Html => {
  const { name, path, is, was, budget, line } = worst
  return html`<div class="lead decision" id="problem-${thing.number}" data-state="${thing.mark}">
    ${kickOf('over', KICKS.over, idOf(thing))}
    <h2><a href="${addressOf(thing)}">${Sentence.plain(thing.says)}</a></h2>
    <div class="tale">
      ${hugeOf(is)}
      <div class="was">
        ${was !== null && html`<p>was ${was}</p>`}
        ${budget !== null && html`<p>Its budget is <b>${budget}</b></p>`}
        <p><a href="/${project}/measured/${path}">${name}</a></p>
      </div>
    </div>
    ${largeRoundsOf(line)} ${knownOf([thing.counted, ...known])} ${decisionOf(thing)}
  </div>`
}

const besideOf = ({ thing, worst }: MeasuredLead): Html =>
  html`<li id="problem-${thing.number}" data-state="${thing.mark}">
    <a href="${addressOf(thing)}"
      >${kickOf('over', KICKS.over, html`<span class="id">${Sentence.name(thing.project)}/${thing.number}</span>`)}<b
        class="nm"
        >${Sentence.plain(thing.says)}</b
      ><span class="no"
        >${thing.stands && html`${Sentence.plain(thing.stands)} `}${Sentence.plain(thing.counted)}</span
      >${roundsOf(worst.line)}</a
    >
  </li>`

const lookOf = (project: string, { mark, says, below, path, line, ask }: MeasuredToLook): Html =>
  html`<li ${ask && html`class="decision" id="measured-${path}" data-state="${ask.state}"`}>
    <a href="/${project}/measured/${path}"
      >${kickOf(mark, KICKS[mark])}<b class="nm">${Sentence.plain(says)}</b
      ><span class="no">${Sentence.plain(below)}</span>${roundsOf(line)}</a
    >${ask && askOf(project, path, ask)}
  </li>`

const newsOf = ({ project, problems, news }: MeasuredPage): Html | null => {
  const [first, ...others] = problems
  if (first === undefined && news.length === 0) return null

  const all = [...others.map(besideOf), ...news.map((one) => lookOf(project, one))]
  const [shown, folded] = [all.slice(0, BESIDE), all.slice(BESIDE)]
  const beside =
    all.length > 0 &&
    html`<div>
      <ul class="also">
        ${shown}
      </ul>
      ${
        folded.length > 0 &&
        html`<details class="fold">
          <summary>${folded.length} more to look at</summary>
          <ul class="also">
            ${folded}
          </ul>
        </details>`
      }
    </div>`
  return html`<div class="news">${first && leadOf(project, first)}${beside}</div>`
}

const rowOf = (project: string, one: MeasurementRow): Html => {
  const isPlain = one.state === 'within' || one.state === 'kept'
  return html`<li>
    <a href="/${project}/measured/${one.path}"
      >${signOf(one.state)}<span class="nm"
        >${one.name}${isPlain ? html`<span class="vh">, ${one.stands}</span>` : html`<small>${one.stands}</small>`}${
          one.at !== null && html`<small>measured ${one.at}</small>`
        }</span
      ><b class="no">${one.is}</b></a
    >
  </li>`
}

const rowsOf = (project: string, rows: readonly MeasurementRow[]): Html =>
  html`<ul class="of-group">
    ${rows.map((one) => rowOf(project, one))}
  </ul>`

const groupOf = (project: string, group: MeasuredGroup, isAlone: boolean): Html =>
  html`<details class="group" ${isAlone && html`open`}>
    <summary>
      ${signOf(group.state)}<b class="nm">${group.name}</b>${roundsOf(group.line)}<span
        class="${group.state === 'over' ? 'bad' : 'quiet'}"
        >${group.count}</span
      >
    </summary>
    ${rowsOf(project, group.rows)}
  </details>`

const groupsOf = (project: string, groups: readonly MeasuredGroup[], isAlone = false): Html =>
  html`<div class="groups">${groups.map((group) => groupOf(project, group, isAlone))}</div>`

const isCalm = ({ state }: MeasuredGroup): boolean => state === 'within' || state === 'kept'

/** All groups. Where they are many, those with something to say are not to be looked for among the others. */
const allOf = (project: string, groups: readonly MeasuredGroup[]): Html => {
  const loud = groups.filter((group) => !isCalm(group))
  const calm = groups.filter(isCalm)
  if (groups.length <= IN_SIGHT || loud.length === 0 || calm.length === 0) {
    return groupsOf(project, groups, groups.length === 1)
  }

  return html`${groupsOf(project, loud)}
    <details class="fold">
      <summary>${calm.length} more, none of them over budget</summary>
      ${groupsOf(project, calm)}
    </details>`
}

/** What is measured in a project, with what moved as its news: docs/specs/015-measurements/measurements.md. */
export const measuredPageOf = (page: MeasuredPage): Html => {
  const { project, says, below, groups } = page
  return html`<h1>${Sentence.plain(says)}</h1>
    <p class="below">${Sentence.plain(below)}</p>
    ${newsOf(page)} ${groups.length > 0 && section('all', 'All of them', allOf(project, groups))}`
}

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
        ${group.rows.length > 0 && section('group', `Beside it, ${group.name}`, rowsOf(project, group.rows))}
      </div>
    </div>`
}
