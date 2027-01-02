import { html } from './html.ts'

/** What of these only tells something: no file, nothing of signing in, and no place on the same page. */
const reading = (...pages: readonly string[]) => ({
  and: [
    { href_matches: pages },
    { not: { href_matches: ['/_/*', '/*.json'] } },
    { not: { selector_matches: "[href^='#']" } },
  ],
})

/** Which pages a browser may fetch before they are opened. A list, for a new address may do something. */
const WHICH = {
  prefetch: [
    // There are few of these on a page, and they are what takes the longest.
    {
      where: {
        or: [
          reading(
            '/:account/:project',
            '/:account/:project/happened',
            '/:account/:project/measured',
            '/:account/:project/days',
          ),
          { href_matches: ['/_/happened', '/_/days'] },
          // It is told of a look once somebody sees it. What is found has the same path.
          { href_matches: { pathname: '/', search: '' } },
        ],
      },
      eagerness: 'moderate',
    },
    // Of these a page may have fifty, so only the one that is being pressed.
    {
      where: {
        or: [
          reading(
            '/:account',
            '/:account/:project/:one',
            '/:account/:project/:one/errors',
            '/:account/:project/happened/*',
            '/:account/:project/days/*',
          ),
          { href_matches: '/_/days/*' },
        ],
      },
      eagerness: 'conservative',
    },
  ],
}

const RULES = JSON.stringify(WHICH)

/** docs/specs/004-interface-design/pages.md, "How fast". */
export const FetchedAhead = {
  /** To the letter as it stands in a page, whose bounds let nothing in that they do not name. */
  rules: RULES,

  inPage: html`<script type="speculationrules">${{ html: RULES }}</script>`,

  /** The same page without them, for where its addresses are others. */
  without: (page: string): string => page.replace(FetchedAhead.inPage.html, ''),
} as const
