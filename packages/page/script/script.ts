import { askAnewIfOld } from './ahead.ts'
import { offerToCopyHere } from './copying.ts'
import { decideHere } from './decide.ts'
import { openFacts } from './facts.ts'
import { findHere } from './find.ts'
import { watchForNews } from './fresh.ts'
import { tellHours } from './hours.ts'
import { hushByEscape } from './hush.ts'
import { listenToKeys } from './keys.ts'
import { closeMenus } from './menus.ts'
import { tellZone } from './zone.ts'

askAnewIfOld()
offerToCopyHere()
decideHere()
openFacts()
listenToKeys(findHere().open)
closeMenus()
hushByEscape()
watchForNews()
tellHours()
document.addEventListener('shown', tellHours)
void tellZone()
