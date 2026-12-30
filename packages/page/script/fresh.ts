import { askedSince } from './decisions.ts'
import { all, first, isFramed, make } from './dom.ts'

const MINUTE = 60_000

/** Set once Reflex says that whoever reads here is not signed in any more. */
const session = { isOver: false, isRenewing: false }

const ask = async (address: string, isLook: boolean): Promise<Document | null> => {
  try {
    const answer = await fetch(address, {
      headers: { accept: 'text/html', ...(isLook ? {} : { 'reflex-peeks': 'yes' }) },
    })
    session.isOver = answer.status === 401
    session.isRenewing = answer.status === 503
    if (!answer.ok) return null
    return new DOMParser().parseFromString(await answer.text(), 'text/html')
  } catch {
    return null
  }
}

/** A page as it is now at the server, or null when that does not answer. */
export const askAgain = (
  address = location.href,
  { isLook = false } = {},
): Promise<Document | null> => askedSince(() => ask(address, isLook))

/** Every thing, with where it stands and how it is known: when that changes, it is new. */
const standingIn = (page: Document): string[] =>
  all('.thing, .row, [data-state]', page).map((thing) => {
    const part = thing.closest('section')?.getAttribute('aria-labelledby')
    const mark = thing.dataset['state'] ?? first('.mark', thing)?.getAttribute('class')
    return [part, thing.id, mark].join(' ')
  })

export const replace = (selector: string, page: Document): void => {
  const [old, now] = [first(selector), first(selector, page)]
  if (old !== null && now !== null) old.replaceWith(now)
}

/** Takes the headline of the server, which counts what is left to decide, and how each project is. */
export const countAgain = async (): Promise<void> => {
  const page = await askAgain()
  if (page === null) return
  // On the page of a project the headline is one with how it is and why.
  const headline = first('.grown') === null ? ['h1', '.below', '.lanes'] : ['.grown']
  for (const selector of headline) replace(selector, page)
  document.title = page.title
}

/** Takes the whole page of the server, in the place of this one. */
export const showAgain = async ({ isLook = true } = {}): Promise<void> => {
  const page = await askAgain(location.href, { isLook })
  if (page === null) {
    location.reload()
    return
  }
  for (const selector of ['main', '.since']) replace(selector, page)
  document.title = page.title
  document.dispatchEvent(new Event('shown'))
}

/** Says whether the page is on a screen, and calls this each time that it comes back there. */
export const onScreen = (cameBack: () => void): (() => boolean) => {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) cameBack()
  })
  if (!isFramed) return () => !document.hidden

  // The software around a frame may keep it where nobody sees it, and tells nothing of that.
  let isShown = true
  new IntersectionObserver((changes) => {
    const wasShown = isShown
    isShown = changes.at(-1)?.isIntersecting ?? isShown
    if (isShown && !wasShown) cameBack()
  }).observe(document.body)
  return () => isShown && !document.hidden
}

const signInAgain = (): (string | HTMLElement)[] => {
  const link = make('a', { className: 'bar box', text: 'You are signed out. Sign in again' })
  // With what stands behind a hash the browser would stay on this page.
  link.setAttribute('href', `${location.pathname}${location.search}`)
  return [link]
}

/**
 * Counts in the bar what came since the page was opened, and shows it once that is pressed: nothing
 * changes under the eyes of who reads.
 */
export const watchForNews = (): void => {
  const bar = make('button', { className: 'bar box news' })
  bar.type = 'button'
  const place = make('span', { role: 'status' })
  first('.top nav')?.prepend(place)

  const say = (...what: (string | HTMLElement)[]) => place.replaceChildren(...what)

  let seen = new Set(standingIn(document))
  const look = async (): Promise<void> => {
    if (!isOnScreen()) return
    const page = await askAgain()
    // After a deploy it answers again before anybody has to know of it.
    if (page === null && session.isRenewing) return
    if (page === null) {
      say(...(session.isOver ? signInAgain() : ['Reflex does not answer.']))
      return
    }

    const fresh = standingIn(page).filter((standing) => !seen.has(standing)).length
    const says = `${fresh} new`
    if (fresh === 0) say()
    else if (bar.textContent !== says || !bar.isConnected) {
      bar.textContent = says
      say(bar)
    }
  }

  const show = async (): Promise<void> => {
    say()
    await showAgain()
    seen = new Set(standingIn(document))
    first('main')?.focus()
  }
  const isKnown = async (): Promise<void> => {
    const page = await askAgain()
    if (page !== null) seen = new Set([...seen, ...standingIn(page)])
  }

  bar.addEventListener('click', () => void show())
  // What a person decided here is no news to them.
  document.addEventListener('decided', () => void isKnown())
  const isOnScreen = onScreen(() => void look())
  setInterval(() => void look(), MINUTE)
}
