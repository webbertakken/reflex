import { FACE_STYLE } from './face-style.ts'

/** How an address looks at which nothing is: docs/specs/004-interface-design/pages.md, "Where nothing is". */
export const NOWHERE_STYLE = `
.trail { display: flex; flex-wrap: wrap; gap: 14px 0; margin: 30px 0 34px }
.trail li { display: grid; grid-auto-flow: column; justify-content: start; max-width: 100% }
.trail li + li::before { align-self: start; content: '/'; padding: 0 16px; color: var(--faint); font: 300 34px var(--mono) }
.trail li > div { display: grid; min-width: 0 }
.trail b, .trail a { font: 600 26px/1.25 var(--mono); letter-spacing: -.03em; overflow-wrap: anywhere; color: var(--ink); text-underline-offset: 6px; text-decoration-color: var(--faint) }
.trail small { margin-top: 5px; display: flex; align-items: center; min-height: 22px; font-size: 14px; color: var(--quiet) }
.trail .shape { width: 11px; height: 11px; margin-right: 7px }
.trail .wrong { color: var(--bad) } .trail b.wrong { text-decoration: underline wavy 1.5px; text-underline-offset: 7px }
.trail .unread { color: var(--faint) }
${FACE_STYLE}
.ways li { position: relative; display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 0 18px; align-items: center; min-height: 76px; padding: 13px 0; border-top: 1px solid var(--line) }
.ways li:hover { background: linear-gradient(90deg, transparent, var(--raised) 12%, var(--raised) 88%, transparent) }
.ways h3 { font-size: 21px } .ways a { color: inherit; text-decoration: none } .ways a::after { content: ''; position: absolute; inset: 0 }
.ways a:focus-visible { outline: none } .ways li:has(a:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 6px }
.ways p { font: 400 14px var(--mono); color: var(--quiet); overflow-wrap: anywhere } .ways .plain-face { background: none; color: var(--quiet) } .plain-face svg { width: 22px; height: 22px }
.instead h2, .ways h2 { font-size: 18px; color: var(--ink) } .instead .find { margin: 10px 0 0 } .instead > p { color: var(--quiet); text-wrap: pretty }
.instead section + section { margin-top: 34px }
.copy { display: grid; gap: 10px; justify-items: start; margin: 12px 0 }
.copy pre { width: 100%; padding: 14px 16px; border-radius: 9px; background: var(--raised); font: 400 14.5px/1.5 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere }
@media (max-width: 820px) { .trail { display: grid; justify-content: start; margin: 22px 0 } .trail li + li::before { padding: 0 10px 0 0; font-size: 26px } .trail b, .trail a { font-size: 21px } }
`
