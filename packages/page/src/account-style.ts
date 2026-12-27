/** What the page of an account looks like besides: docs/specs/014-accounts/accounts.md, "Its page". */
export const ACCOUNT_STYLE = `
.account { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start }
.part { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 24px; align-items: center; min-height: 66px; padding: 11px 0; border-top: 1px solid var(--line) }
.part h3 { font-size: 17px; letter-spacing: 0 } .part h3 a { color: inherit; text-underline-offset: 4px; text-decoration-color: var(--faint) }
.back { margin-top: 24px }
.kept { color: var(--quiet); font-size: 15px; text-underline-offset: 4px; padding: 10px 0 }
.part p, .another p, .steps { color: var(--quiet); text-wrap: pretty }
.acts { display: grid; gap: 8px; justify-items: end }
.part .choice { min-height: 40px; padding: 5px 14px; font-size: 15px }
.field { padding: 12px 0 0; border-top: 1px solid var(--line) } .field label { color: var(--quiet); font-size: 15px }
.field > div { display: flex; align-items: center; gap: 10px; margin-top: 6px }
.field input[id] { flex: 1; min-width: 0; min-height: 44px; padding: 0 14px; border: 1.5px solid var(--edge); border-radius: 9px; background: var(--raised); color: var(--ink); font: 400 16px var(--mono) }
.before { color: var(--faint); font: 400 16px var(--mono); overflow-wrap: anywhere }
.copy { display: grid; gap: 10px; justify-items: start; margin-top: 10px }
pre { width: 100%; padding: 14px 16px; border-radius: 9px; background: var(--raised); font: 400 14.5px/1.5 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere }
.once { padding: 16px; margin: 4px 0 16px; border: 1.5px solid var(--key); border-radius: 12px }
.wrong { padding: 0 0 12px; color: var(--bad) }
.steps { padding-left: 22px } .steps li { padding: 4px 0 } .steps a { color: inherit; text-underline-offset: 4px }
.another { border-top: 1px solid var(--line) } .another summary { min-height: 48px; display: flex; align-items: center; gap: 8px; width: fit-content; color: var(--quiet) }
.another summary::before { content: '+'; width: 1ch } .another[open] summary::before { content: '−' }
.another summary:hover { text-decoration: underline }
@media (max-width: 1180px) { .account { grid-template-columns: minmax(0, 1fr) } }
@media (max-width: 520px) {
  .part:has(.acts) { grid-template-columns: minmax(0, 1fr) } .acts { grid-auto-flow: column; justify-content: start } .part .choice { min-height: 44px }
  .field > div { flex-wrap: wrap } .field input[id] { flex-basis: 100% }
}
`
