import { decided } from './decisions.ts'
import { all, first, make, thingOf } from './dom.ts'
import { answerAgain } from './facts.ts'
import { countAgain, showAgain } from './fresh.ts'

type Told = { readonly isDone: boolean; readonly says: string }

const post = async (address: string, fields: URLSearchParams): Promise<Told> => {
  try {
    const answer = await fetch(address, { method: 'POST', body: fields })
    return { isDone: answer.ok, says: await answer.text() }
  } catch {
    return { isDone: false, says: 'Reflex does not answer. Try it again.' }
  }
}

const tell = (address: string, fields: URLSearchParams): Promise<Told> =>
  decided(post(address, fields))

/** What a form says, with what the button says that sent it. */
const fieldsOf = (form: HTMLFormElement, sentBy: HTMLElement | null): URLSearchParams => {
  const fields = new URLSearchParams()
  for (const [name, value] of new FormData(form, sentBy))
    if (typeof value === 'string') fields.set(name, value)
  return fields
}

/** What takes back what these fields say. */
const undoOf = (fields: URLSearchParams): URLSearchParams => {
  const undo = new URLSearchParams(fields)
  if (undo.get('does') === 'choose') undo.set('choice', '')
  else undo.set('does', 'undo')
  return undo
}

/** Says why nothing changed, beside the choices. */
const refuse = (choices: Element, says: string): void => {
  first('.refused', choices)?.remove()
  choices.append(make('p', { className: 'refused bad', text: says, role: 'alert' }))
}

/** What waits for a person after this thing, or before it when it was the last. */
const nextOf = (thing: HTMLElement): HTMLElement | null => {
  const open = all('.thing').filter((one) => one === thing || !('decided' in one.dataset))
  const at = open.indexOf(thing)
  return open[at + 1] ?? open[at - 1] ?? null
}

/** Opens the next thing that waits for a person, so that all can be gone through by key. */
export const goOnAfter = (thing: HTMLElement): boolean => {
  const next = nextOf(thing)
  const [details, summary] = [next && first('details', next), next && first('summary', next)]
  details?.setAttribute('open', '')
  summary?.focus()
  return summary !== null
}

/** Folds a thing to one line that says what follows, and lets that be undone. */
const fold = (
  thing: HTMLElement,
  form: HTMLFormElement,
  fields: URLSearchParams,
  follows: string,
) => {
  const line = make('div', { className: 'done' })
  const undo = make('button', { className: 'choice', text: 'Undo' })
  undo.type = 'button'
  // As it stands, for its blanks are boxes and no words.
  const says = make('h3')
  says.append(...(first('h3', thing)?.cloneNode(true).childNodes ?? []))
  line.append(says, make('p', { className: 'quiet', text: follows, role: 'status' }), undo)
  const its = [...thing.children].filter((one) => one instanceof HTMLElement)
  for (const one of its) one.hidden = true
  thing.dataset['decided'] = ''
  thing.append(line)
  if (!goOnAfter(thing)) undo.focus()

  undo.addEventListener('click', () => {
    void tell(form.action, undoOf(fields)).then((told) => {
      if (!told.isDone) return refuse(line, told.says)
      line.remove()
      for (const one of its) one.hidden = false
      delete thing.dataset['decided']
      first('summary', thing)?.focus()
      return countAgain()
    })
  })
}

/** Takes no other choice of a thing while one is under way. A button that says so keeps its focus. */
const wait = (thing: HTMLElement, isWaiting: boolean): void => {
  if (isWaiting) thing.dataset['waiting'] = ''
  else delete thing.dataset['waiting']
  for (const choice of all('.choice', thing)) choice.ariaDisabled = isWaiting ? 'true' : null
}

const decide = async (form: HTMLFormElement, sentBy: HTMLElement | null): Promise<void> => {
  const article = form.closest('article')
  const thing = article ?? thingOf(form) ?? form.closest<HTMLElement>('.setting')
  const choices = form.closest('.choices')
  if (thing === null || choices === null || 'waiting' in thing.dataset) return

  wait(thing, true)
  const fields = fieldsOf(form, sentBy)
  const { isDone, says } = await tell(form.action, fields)
  if (!isDone) {
    wait(thing, false)
    return refuse(choices, says)
  }

  document.dispatchEvent(new Event('decided'))
  if (thing === article) return answerAgain(thing, form.action)
  if (thing.matches('.decision, .setting')) {
    await showAgain()
    // A switch stands where it was, so whoever pressed it can press it again.
    const again = first(`#${thing.id} [role="switch"]`) ?? first('main')
    return again?.focus({ preventScroll: true })
  }
  if (thing.matches('.row')) return showAgain()
  wait(thing, false)
  fold(thing, form, fields, says)
  return countAgain()
}

/** Lets a person decide without leaving the page. */
export const decideHere = (): void => {
  document.addEventListener('submit', (event) => {
    if (!(event.target instanceof HTMLFormElement) || event.target.method !== 'post') return
    // What somebody writes opens on a page of its own.
    if (event.target.matches('.write form, .take-back')) return
    event.preventDefault()
    void decide(event.target, event.submitter)
  })
  document.addEventListener('click', (event) => {
    const later = event.target instanceof Element && event.target.closest('.later')
    const thing = later && thingOf(later)
    if (!thing) return
    event.preventDefault()
    first('details', thing)?.removeAttribute('open')
    goOnAfter(thing)
  })
}
