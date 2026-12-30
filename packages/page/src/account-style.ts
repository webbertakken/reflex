import { BEGINNING_STYLE } from './beginning-style.ts'
import { FACE_STYLE } from './face-style.ts'

/** What the page of an account looks like besides: docs/specs/014-accounts/accounts.md, "Its page". */
export const ACCOUNT_STYLE = `
.account { grid-template-columns: minmax(0, 1fr) 520px; align-items: start; margin-top: 12px }
.account h2 { font-size: 18px; color: var(--ink) } .account section + section { margin-top: 38px }
${BEGINNING_STYLE}
${FACE_STYLE} .account .face { grid-row: auto; align-self: start }
.fill { position: relative; display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; gap: 4px 18px; padding: 15px 0; border-top: 1px solid var(--line) }
.account .fill .face { grid-row: span 3 } .fill h3 { font-size: 21px } .fill h3 a, .part h3 a { color: inherit; text-decoration: none } .fill h3 a:hover, .part h3 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.percent { font-size: 26px; line-height: 1; letter-spacing: -.02em; align-self: end } .near .percent { color: var(--bad) }
.bar-of, .fill p { grid-column: 2 / -1 } .bar-of { width: 100%; height: 12px; border-radius: 4px } .bar-of path { stroke: var(--key); vector-effect: non-scaling-stroke; stroke-width: 24px } .bar-of .all { stroke: var(--calm) } .near .bar-of path:not(.all) { stroke: var(--bad) }
.fill p { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 14px; font-size: 15px; color: var(--quiet) }
.pips { display: inline-flex; flex-wrap: wrap; gap: 3px; margin-right: 12px } .pips i { width: 10px; height: 10px; border-radius: 3px; border: 1.5px solid var(--edge) } .pips .has { background: var(--key); border-color: var(--key) }
.lead { color: var(--quiet); margin: -2px 0 10px }
.part { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; gap: 6px 16px; align-items: center; padding: 13px 0; border-top: 1px solid var(--line) }
.person { border-radius: 50% } .account .person { background: var(--calm) } .awaited { background: none; border: 1.5px dashed var(--edge); color: var(--quiet) } .key-face svg { width: 24px; height: 24px; stroke-width: 1.4 }
.part h3 { font-size: 18px; letter-spacing: 0 }
.used { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 7px } .part .by { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); font-size: 15px }
.account .face.small { width: 18px; height: 18px; border-radius: 5px; font-size: 13px; align-self: center; letter-spacing: -.06em }
.older { display: grid; gap: 8px; justify-items: start; margin: 12px 0; padding: 12px 14px; border-radius: 9px; background: var(--raised) } .older li { padding: 3px 0; color: var(--quiet) }
.back { margin-top: 24px }
.kept { color: var(--quiet); font-size: 15px; text-underline-offset: 4px; padding: 4px 0 }
.part p, .another p, .steps { color: var(--quiet); text-wrap: pretty }
.onward { margin-top: 18px }
.part .choice { min-height: 40px; padding: 5px 14px; font-size: 15px }
.field { padding: 12px 0 0; border-top: 1px solid var(--line) } .field label { color: var(--quiet); font-size: 15px }
.field > div { display: flex; align-items: center; gap: 10px; margin-top: 6px }
.field input[id] { flex: 1; min-width: 0; min-height: 44px; padding: 0 14px; border: 1.5px solid var(--edge); border-radius: 9px; background: var(--raised); color: var(--ink); font: 400 16px var(--mono) }
.before { color: var(--faint); font: 400 16px var(--mono); overflow-wrap: anywhere }
.copy { display: grid; gap: 10px; justify-items: start; margin-top: 10px }
pre { width: 100%; padding: 14px 16px; border-radius: 9px; background: var(--raised); font: 400 14.5px/1.5 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere }
.once { padding: 16px; margin: 4px 0 16px; border: 1.5px solid var(--key); border-radius: 12px }
.wrong { padding: 0 0 12px; color: var(--bad) }
.steps { padding-left: 22px; margin-bottom: 8px } .steps li { padding: 4px 0 } .steps a { color: inherit; text-underline-offset: 4px }
.another { border-top: 1px solid var(--line) } .part .another { border: 0 } .another[open] { padding-bottom: 14px } .another summary { min-height: 48px; display: flex; align-items: center; gap: 8px; width: fit-content; color: var(--quiet) }
.another summary::before { content: '+'; width: 1ch } .another[open] summary::before { content: '−' }
.another summary:hover { text-decoration: underline }
.lost { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; color: var(--quiet) } .later { margin-top: 28px } .later .side { margin-top: 12px }
.replace summary { padding: 8px 0; gap: 14px; flex-wrap: wrap } .replace summary::before, .replace[open] summary::before { content: none } .replace .choice { display: inline-flex; align-items: center; color: var(--ink) } .replace summary:hover { text-decoration: none } .replace summary:hover .choice { border-color: var(--ink) }
.replace li { padding: 14px 0; border-top: 1px solid var(--line) } .replace h4 { font-size: 16px } .replace form { margin-top: 10px }
@media (max-width: 1180px) { .account { grid-template-columns: minmax(0, 1fr) } }
@media (max-width: 520px) {
  .part > form { grid-column: 2 } .part .choice { min-height: 44px }
  .field > div { flex-wrap: wrap } .field input[id] { flex-basis: 100% }
}
`
