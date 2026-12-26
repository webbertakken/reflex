import { decideHere } from './decide.ts'
import { first } from './dom.ts'
import { openFacts } from './facts.ts'
import { findHere } from './find.ts'
import { watchForNews } from './fresh.ts'
import { tellHours } from './hours.ts'
import { listenToKeys } from './keys.ts'
import { tellZone } from './zone.ts'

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
openFacts()
listenToKeys(findHere().open)
closeMenus()
watchForNews()
tellHours()
document.addEventListener('shown', tellHours)
void tellZone()
