import { decideHere } from './decide.ts'
import { first } from './dom.ts'
import { watchForNews } from './fresh.ts'
import { tellHours } from './hours.ts'
import { listenToKeys } from './keys.ts'

/** A menu closes when somebody turns away from it. */
const closeMenus = (): void => {
  document.addEventListener('click', ({ target }) => {
    const menu = first('.since')
    if (target instanceof Node && !menu?.contains(target)) menu?.removeAttribute('open')
  })
  document.addEventListener('keydown', ({ key }) => {
    const menu = first('.since[open]')
    if (key !== 'Escape' || menu === null) return
    menu.removeAttribute('open')
    first('summary', menu)?.focus()
  })
}

decideHere()
listenToKeys()
closeMenus()
watchForNews()
tellHours()
document.addEventListener('shown', tellHours)
