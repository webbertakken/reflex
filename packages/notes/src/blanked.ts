import { Secrets } from '@reflex/lines'

const MAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi

const ADDRESS = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.]*\d)/g

/** Addresses that name nobody's house: this machine and a home network. */
const AT_HOME = /^(?:0|10|127|192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\./

/** What is kept of somebody's words: docs/specs/017-daybook/daybook.md, "What is blanked". */
export const blanked = (words: string): string =>
  Secrets.blank(words)
    .replace(MAIL, '<mail address>')
    .replace(ADDRESS, (address) => (AT_HOME.test(address) ? address : '<ip address>'))
