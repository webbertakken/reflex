import { all, first, thingOf } from './dom.ts'

const places = (): HTMLElement[] => all('.thing:not([data-decided]) summary, .row')

/** Where somebody is: at a fact that is open, or else what has the focus, or else what is open. */
const here = (): HTMLElement | null =>
  first('.sheet:popover-open article, main > article') ??
  thingOf(document.activeElement) ??
  first('.decision') ??
  thingOf(first('.thing:not([data-decided]) [open]')) ??
  first('.thing:not([data-decided])')

const go = (by: 1 | -1): void => {
  first('.sheet:popover-open')?.hidePopover()
  const inOrder = places()
  const at = inOrder.findIndex((place) => thingOf(place) === thingOf(document.activeElement))
  const next = at === -1 ? inOrder.at(by === 1 ? 0 : -1) : inOrder[at + by]
  if (next === undefined) return
  if (next.matches('.row')) next.tabIndex = -1
  next.focus()
}

/** A day of the daybook has one note open, and all others have things to go through. */
const turnOr = (way: string, by: 1 | -1): void => {
  if (first('#note') === null) go(by)
  else first(way)?.click()
}

/** Presses a choice of the thing where somebody is, but only when they can see what it is. */
const press = (selector: string, nth = 0): void => {
  const thing = here()
  if (thing === null) return
  const details = first(':scope > details', thing)
  const isSaid = thing.matches('.is-in-full') || details?.hasAttribute('open') !== false
  if (isSaid) all(selector, thing)[nth]?.click()
  else details?.setAttribute('open', '')
}

/** A press, the way to a form, or what opens one. Those within a form that is closed are nobody's yet. */
const CHOICES =
  ':is(form .choice, a.choice, summary.choice):not(:is(.answering, .joining):not([open]) form *)'

const DOES: Readonly<Record<string, () => void>> = {
  j: () => turnOr('#to-next', 1),
  k: () => turnOr('#to-prev', -1),
  1: () => press(CHOICES, 0),
  2: () => press(CHOICES, 1),
  3: () => press(CHOICES, 2),
  l: () => press('.later'),
  h: () => first('#to-happened')?.click(),
  e: () => first('#to-errors')?.click(),
  d: () => first('#to-daybook')?.click(),
  t: () => first('#as-text')?.click(),
}

/** The keys of the page: docs/specs/004-interface-design/parts.md, "Focus, keys and motion". */
export const listenToKeys = (find: () => void): void => {
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    // Who types means the letters, and who finds is not on the page.
    const isTyping =
      event.target instanceof Element && event.target.matches('input, textarea, select')
    if (isTyping || first('dialog[open]') !== null) return
    const does = event.key === '/' ? find : DOES[event.key.toLowerCase()]
    if (does === undefined) return
    event.preventDefault()
    does()
  })
}
