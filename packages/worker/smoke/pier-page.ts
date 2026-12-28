import { SiteVocabulary, tellReflex } from '@webbertakken/reflex/page'

/** An app that writes its pages behind a `#`, as in `/app#/orders/of-ada`. */
const { seen } = tellReflex({
  vocabulary: SiteVocabulary.of({ pages: ['/', '/news', '/orders/[order]'] }),
  version: '1.0.0',
  at: () => location.hash.slice(1),
})
addEventListener('hashchange', seen)
