import { html, type Html } from './html.ts'

const DIGEST = /^[\da-f]{40}$/

/** What must be copied to the letter. The path of a file goes on another line behind a slash first. */
export const toTheLetter = (text: string): Html => {
  const [first, ...rest] = text.split(/(?<=\/)/)
  return html`<code>${first}${rest.map((part) => html`<wbr />${part}`)}</code>`
}

/** A digest of a commit is known by its first letters, as git has it. */
export const shortOf = (version: string): string =>
  DIGEST.test(version) ? version.slice(0, 7) : version

/** A version by its name. All of a digest is told where a pointer rests on it, and in the text of the page. */
export const versionOf = (version: string): Html =>
  DIGEST.test(version)
    ? html`<code title="${version}">${shortOf(version)}</code>`
    : toTheLetter(version)
