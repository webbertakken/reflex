import type { MeasuredAsk, MeasuredNear, MeasurementRow, Thing } from '@reflex/handover'
import { formsOf, markedOf } from './choices.ts'
import { html, type Html } from './html.ts'
import { smallRulerOf } from './ruler.ts'
import { Sentence } from './sentence.ts'
import { signOf } from './sign.ts'

const addressOf = ({ project, number }: Thing): string => `/${project}/${number}`

/** A number large, with its unit beside it. */
export const muchOf = ({ is, times, state }: MeasuredNear): Html => {
  const unit = is.replace(/^\D*[\d.,]+/, '')
  const number = is.slice(0, is.length - unit.length)
  return html`<p class="much ${state === 'over' && 'bad'}">
    <b>${number}${unit !== '' && html`<small>${unit}</small>`}</b
    >${times && html`<span>${times}</span>`}
  </p>`
}

/** Where a problem stands, and what can be done about it. What somebody does here shows the page anew. */
export const decisionOf = (thing: Thing): Html => {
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
export const askOf = (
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

const rowOf = (project: string, one: MeasurementRow): Html => {
  const isPlain = one.state === 'within' || one.state === 'kept'
  return html`<li>
    <a href="/${project}/measured/${one.path}"
      >${signOf(one.state)}<span class="nm"
        >${one.name}${isPlain ? html`<span class="vh">, ${one.stands}</span>` : html`<small>${one.stands}</small>`}${
          one.at !== null && html`<small>measured ${one.at}</small>`
        }</span
      ><span class="short">${one.ruler && smallRulerOf(one.ruler)}</span
      ><b class="no">${one.is}</b></a
    >
  </li>`
}

export const measurementsOf = (project: string, rows: readonly MeasurementRow[]): Html =>
  html`<ul class="of-group">
    ${rows.map((one) => rowOf(project, one))}
  </ul>`
