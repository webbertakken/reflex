/** What the pages of signing in look like besides: docs/specs/013-signing-in/signing-in.md, "How it goes". */
export const WAY_IN_STYLE = `
.way-in { max-width: 620px; gap: 20px } .way-in p a { color: inherit; text-underline-offset: 4px } .way-in .choice.first { min-height: 52px; padding: 10px 22px; font-size: 18px }
.way-in h2 { font-size: 21px; color: var(--ink); margin: 22px 0 -10px } .way-in > p { text-wrap: pretty } .way-in > p:not(.below) { color: var(--quiet) }
.address { display: grid; gap: 6px; width: 100% } .address b { padding: 12px 16px; border-radius: 9px; background: var(--raised); color: var(--ink); font: 400 16px/1.5 var(--mono) }
.copy { display: grid; gap: 10px; justify-items: start; width: 100% }
.copy pre { width: 100%; padding: 14px 16px; border-radius: 9px; background: var(--raised); font: 400 15px/1.5 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere }
`
