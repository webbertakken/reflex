// The way to the first message goes on by itself, without a press and without losing what is on the
// page: docs/specs/014-accounts/accounts.md, "The first minute".

import { offerToCopy } from './copying.ts'
import { first, make, under } from './dom.ts'
import { askAgain, onScreen, replace } from './fresh.ts'

const [SOON, LATE] = [4000, 60_000]

/** The longer nothing comes, the less often it is asked for. */
const pauseAfter = (waited: number): number => Math.min(LATE, Math.max(SOON, waited / 20))

const standsIn = (page: Document): string | undefined =>
  first('[data-stands]', page)?.dataset['stands']

/** Pieces that hold nothing to copy. */
const NO_WORDS = new Set(['h1', '.below', '#begun'])

/** Takes each piece by itself, but for the step that shows a secret, which no page has twice. */
const goOn = (page: Document): void => {
  const steps = ['key', 'agent', 'message', 'repairs'].map((step) => `[data-step=${step}]`)
  const [begins, stands] = [first('[data-stands]'), standsIn(page)]
  if (begins !== null && stands !== undefined) begins.dataset['stands'] = stands
  for (const piece of ['h1', '.below', '#begun', ...steps, '#rest']) {
    if (first(`${piece} .once`) !== null) continue
    // What somebody opened below is not closed under their hands.
    if (piece === '#rest' && first('#rest [open]') !== null) continue
    replace(piece, page)
    if (!NO_WORDS.has(piece)) offerToCopy(first(piece) ?? undefined)
  }
  document.title = page.title
}

/** Looks for the next step while this one is waited for, and says so once it came. */
export const watchBeginning = (): void => {
  const begins = first('[data-stands]')
  const { stands, at: path } = begins?.dataset ?? {}
  if (begins === null || path === undefined || stands === 'told') return

  const at = `${under}${path}`

  const heard = make('p', { className: 'vh', role: 'status' })
  begins.append(heard)

  let [now, since, timer] = [stands, Date.now(), 0]
  const isOver = (): boolean => now === 'told' || now === undefined
  const look = async (): Promise<void> => {
    clearTimeout(timer)
    const page = isOnScreen() ? await askAgain(at) : null
    if (page !== null && standsIn(page) !== now) {
      now = standsIn(page)
      since = Date.now()
      // At home a project stands among all others from the moment that it was set up.
      if (now === undefined && first('.once') === null) location.assign(at)
      if (now === undefined) return
      goOn(page)
      heard.textContent = first('h1')?.textContent ?? ''
    }
    clearTimeout(timer)
    if (!isOver()) timer = window.setTimeout(() => void look(), pauseAfter(Date.now() - since))
  }
  const isOnScreen = onScreen(() => {
    if (!isOver()) void look()
  })
  void look()
}
