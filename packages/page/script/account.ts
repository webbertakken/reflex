import { watchBeginning } from './beginning.ts'
import { offerToCopy } from './copying.ts'
import { all } from './dom.ts'
import { findHere } from './find.ts'
import { listenToKeys } from './keys.ts'
import { tellZone } from './zone.ts'

offerToCopy()
watchBeginning()
listenToKeys(findHere().open)
// A page that shows a secret is never asked for again, for it would come back without it.
if (all('.once').length === 0) void tellZone()
