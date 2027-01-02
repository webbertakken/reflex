import { openFetchedAhead } from './ahead.ts'
import { watchBeginning } from './beginning.ts'
import { offerToCopyHere } from './copying.ts'
import { all } from './dom.ts'
import { findHere } from './find.ts'
import { listenToKeys } from './keys.ts'
import { tellZone } from './zone.ts'

openFetchedAhead()
offerToCopyHere()
listenToKeys(findHere().open)
// A page that shows a secret is never asked for again, for it would come back without it.
if (all('.once').length > 0) watchBeginning()
// What it watches is there to stay only once the page is in the zone of who reads.
else void tellZone().then(watchBeginning)
