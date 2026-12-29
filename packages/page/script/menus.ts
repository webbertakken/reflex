import { all, first } from './dom.ts'

const open = (): HTMLElement[] => all('.since[open], .scopes[open]')

/** A menu closes when somebody turns away from it. */
export const closeMenus = (): void => {
  document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Node)) return
    for (const menu of open()) if (!menu.contains(target)) menu.removeAttribute('open')
  })
  document.addEventListener('keydown', (event) => {
    const [menu] = open()
    if (event.key !== 'Escape' || menu === undefined) return
    // Closing it is all that this press means.
    event.stopImmediatePropagation()
    menu.removeAttribute('open')
    first('summary', menu)?.focus()
  })
}
