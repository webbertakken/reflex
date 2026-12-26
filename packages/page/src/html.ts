/** HTML that was made here. Any other text is only ever put into it as words. */
export type Html = { readonly html: string }

/** Null, undefined and false leave nothing behind. */
type Within = Html | string | number | null | undefined | false | readonly Within[]

const ESCAPED: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const inHtml = (within: Within): string => {
  if (within === null || within === undefined || within === false) return ''
  if (typeof within === 'string')
    return within.replaceAll(/[&<>"']/g, (one) => String(ESCAPED[one]))
  if (typeof within === 'number') return String(within)
  return 'html' in within ? within.html : within.map(inHtml).join('')
}

/** A template is written over many lines for whoever reads it here. */
const onOneLine = (part: string): string => part.replaceAll(/\s*\n\s*/g, ' ')

/**
 * Makes HTML of a template. What stands between its parts becomes words, whatever is in it: anybody
 * can send an error, so no text of it may ever be a tag.
 */
export const html = (parts: TemplateStringsArray, ...between: readonly Within[]): Html => ({
  html: parts.map((part, at) => onOneLine(part) + inHtml(between[at])).join(''),
})
