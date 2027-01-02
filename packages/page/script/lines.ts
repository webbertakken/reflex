import { openFetchedAhead } from './ahead.ts'
import { offerToCopyHere } from './copying.ts'
import { all, first } from './dom.ts'
import { findHere } from './find.ts'
import { askAgain, replace } from './fresh.ts'
import { goLive } from './live.ts'
import { closeMenus } from './menus.ts'
import { drawTime } from './strip.ts'
import { tellZone } from './zone.ts'

openFetchedAhead()
const { open: find } = findHere()
closeMenus()
offerToCopyHere()
drawTime()
const { toggle, toEnd } = goLive()
void tellZone()

const links = (selector = ''): HTMLElement[] => all(`.list li${selector} a.text`)

/** Goes to a row before or after this one. Of lines the newest comes first, for it stands at the end. */
const go = (by: 1 | -1, selector = ''): void => {
  const some = links(selector)
  const here = document.activeElement
  const after = (row: HTMLElement): boolean =>
    here !== null && (here.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  const isAtRow = here?.matches('.list li a.text') === true
  if (!isAtRow) (first('.stream') === null ? some[0] : some.at(-1))?.focus()
  else (by === 1 ? some.find(after) : some.findLast((row) => row !== here && !after(row)))?.focus()
}

/** Goes to the next project of the list, or to the one before. */
const read = (by: 1 | -1): void => {
  const scopes = all('.scopes li a')
  const at = scopes.findIndex((scope) => scope.ariaCurrent !== null)
  scopes[at + by]?.click()
}

/** Decides of the fault that is open, or of the one in the row where somebody is. */
const decide = async (...choices: readonly string[]): Promise<void> => {
  const button = choices.flatMap(
    (does) => first(`.acts form:has([name="does"][value="${does}"]) button`) ?? [],
  )[0]
  if (button !== undefined) {
    button.click()
    return
  }

  const row = document.activeElement?.closest<HTMLAnchorElement>('.fault a.text')
  const [does] = choices
  if (!row || does === undefined || !/\/errors\/\d+$/.test(row.pathname)) return
  const nth = links().indexOf(row)
  const answer = await fetch(row.pathname, { method: 'POST', body: new URLSearchParams({ does }) })
  const page = answer.ok ? await askAgain() : null
  if (page === null) return
  replace('.list', page)
  links()[Math.min(nth, links().length - 1)]?.focus()
}

const DOES: Readonly<Record<string, () => unknown>> = {
  '/': find,
  j: () => go(1),
  k: () => go(-1),
  e: () => go(1, '.error'),
  E: () => go(-1, '.error'),
  f: () => first('.tools input[type=search]')?.focus(),
  l: toggle,
  r: () => decide('resolve', 'unresolve'),
  i: () => decide('ignore', 'unignore'),
  '[': () => read(-1),
  ']': () => read(1),
  t: () => first('#as-text')?.click(),
  End: toEnd,
  Escape: () => first('.back')?.click(),
}

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
  if (first('dialog[open]') !== null) return
  if (event.target instanceof HTMLInputElement) {
    if (event.key === 'Escape') event.target.blur()
    return
  }
  const does = DOES[event.key]
  if (does === undefined) return
  event.preventDefault()
  void does()
})
