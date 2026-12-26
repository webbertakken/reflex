import { SiteVocabulary, tellReflex } from '@reflex/site/page'

/** A site that says nothing of itself but which pages it has. */
const vocabulary = SiteVocabulary.of({ pages: ['/', '/news', '/orders/[order]'] })

tellReflex({ vocabulary, version: '1.0.0' })

addEventListener('break', () => {
  throw new TypeError("Cannot read properties of undefined (reading 'secret')")
})
