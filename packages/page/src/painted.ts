import { html, type Html } from './html.ts'

const WORDS =
  'abstract as async await break case catch class const continue def default defer delete do elif else enum except export extends false finally fn for from func function go if impl implements import in instanceof interface is lambda let loop match mod mut new nil none not null of or package pass private protected pub public raise readonly return select self static struct super switch this throw trait true try type typeof undefined use var void while with yield'

/** In these a comment begins with a #; in all others with two slashes. */
const HAS_HASHES = /\.(?:py|rb|sh|bash|ya?ml|toml|pl|r|ex|exs)$/i

const LITERAL = /"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?|`(?:[^`\\]|\\.)*`?/.source
const OTHERS = `(?<literal>${LITERAL})|(?<word>\\b(?:${WORDS.replaceAll(' ', '|')})\\b)|(?<digits>\\b\\d[\\w.]*)`
const BY_SLASHES = new RegExp(
  `(?<comment>//.*|/\\*.*?(?:\\*/|$)|^\\s*\\*(?:[ /].*)?$)|${OTHERS}`,
  'g',
)
const BY_HASHES = new RegExp(`(?<comment>(?<!\\S)#.*)|${OTHERS}`, 'g')

const KINDS = ['comment', 'literal', 'word', 'digits'] as const

/**
 * A row of code in the colours of what it is made of. It is read by itself, so a text that began in
 * a row before it is not known as one.
 */
export const painted = (file: string, row: string): Html => {
  const found = [...row.matchAll(HAS_HASHES.test(file) ? BY_HASHES : BY_SLASHES)]
  const pieces = found.map((one, nth) => {
    const before = found[nth - 1]
    const from = before === undefined ? 0 : before.index + before[0].length
    const kind = KINDS.find((name) => one.groups?.[name] !== undefined)
    return html`${row.slice(from, one.index)}<span class="${kind}">${one[0]}</span>`
  })
  const last = found.at(-1)
  return html`${pieces}${last === undefined ? row : row.slice(last.index + last[0].length)}`
}
