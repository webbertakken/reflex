// What a reader finds on a page, for the tests that compare it with its text.

/** What stands on a page for whoever sees it or hears it, but for how the facts are counted. */
export const readOf = (page: string): string =>
  page
    .replace(/^[^]*<main[^>]*>/, '')
    .replaceAll(/<p class="sheet"[^]*?<\/p>/g, '')
    .replaceAll(/<(text|span) class="scale"[^]*?<\/\1\s*>/g, '')
    .replaceAll(/<[^>]*? aria-label="([^"]*)"[^>]*>/g, ' $1 ')
    .replaceAll(/<[^>]*>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .replaceAll(' .', '.')

/** Every number, as in `9,655`, `03:12`, `2.31.0` and `9½`. */
export const numbersIn = (text: string): ReadonlySet<string> =>
  new Set(text.match(/\d(?:[\d.,:]*\d)?½?/g))

/** The numbers of a page that its text does not have. */
export const missingIn = (text: string, page: string): string[] => [
  ...numbersIn(readOf(page)).difference(numbersIn(text)),
]

/** For tags leave spaces behind, and a blank is read aloud as one. */
export const lettersOf = (text: string): string =>
  text.replaceAll(/blank, |&(quot|#39);/g, '').replaceAll(/[^\p{L}\d]/gu, '')
