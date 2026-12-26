import { first, make } from './dom.ts'
import { askAgain } from './fresh.ts'

/** What a fact says for itself, as it is now at the server. */
const articleAt = async (address: string): Promise<HTMLElement> => {
  const page = await askAgain(address)
  const article = page && first('article', page)
  return article ?? make('article', { text: 'Reflex does not answer. Try it again.' })
}

/** Shows what came of a decision at a fact, in the place where that was made. */
export const answerAgain = async (article: HTMLElement, address: string): Promise<void> => {
  const now = await articleAt(article.closest('.sheet') ? address : location.href)
  article.replaceWith(now)
  now.tabIndex = -1
  now.focus()
}

/** Shows in place what a fact says for itself. Without a script it leads to a page that does. */
export const openFacts = (): void => {
  const sheet = make('div', { className: 'sheet', role: 'dialog' })
  sheet.popover = 'auto'
  sheet.tabIndex = -1
  document.body.append(sheet)

  let opened: HTMLAnchorElement | null = null
  let pressedOpen: HTMLAnchorElement | null = null
  const isOpen = (): boolean => sheet.matches(':popover-open')

  const open = async (fact: HTMLAnchorElement): Promise<void> => {
    const article = await articleAt(fact.href)
    sheet.replaceChildren(article)
    sheet.ariaLabel = fact.textContent
    sheet.showPopover({ source: fact })
    sheet.focus()
    fact.ariaExpanded = 'true'
    opened = fact
  }

  sheet.addEventListener('beforetoggle', ({ newState }) => {
    if (newState === 'closed') opened?.removeAttribute('aria-expanded')
  })
  // Pressing beside a sheet closes it, so by the time of the click nobody could tell that it was open.
  document.addEventListener('pointerdown', () => (pressedOpen = isOpen() ? opened : null), true)
  document.addEventListener('click', (event) => {
    const fact =
      event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a.fact')
    if (!fact || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    if (fact === pressedOpen || (isOpen() && fact === opened)) {
      pressedOpen = null
      if (isOpen()) sheet.hidePopover()
      return
    }
    void open(fact)
  })
}
