/** How things to decide, what was done and the months look: docs/specs/004-interface-design/parts.md. */
export const THINGS_STYLE = `
td a:not(.fact) { color: inherit; text-underline-offset: 5px }
.thing summary, .thing .body { display: grid; grid-template-columns: 176px minmax(0, 1fr) 420px; column-gap: 32px }
.thing { border-top: 1px solid var(--line) }
.thing summary { padding: 12px 0; align-items: start; min-height: 66px }
.thing summary:hover h3 { text-decoration: underline 1.5px; text-underline-offset: 5px; text-decoration-color: var(--faint) }
.thing summary:focus-visible { outline: none }
.thing summary:focus-visible h3 { width: fit-content; outline: 2px solid var(--ink); outline-offset: 4px; border-radius: 3px }
.choose { list-style: none; align-items: start; gap: 14px 28px; padding: 0 0 16px } .thing > [hidden] { display: none } .thing .counted { padding-bottom: 12px } .choose > div { max-width: 21ch } .choose p { margin-top: 6px; font-size: 14px; line-height: 1.35; color: var(--quiet) } .choose a { display: inline-block; padding: 10px 0 }
.thing h3 .mark { margin-right: 10px; vertical-align: -1px }
.who { font-weight: 600; padding-top: 3px; overflow-wrap: anywhere }
.face.small { display: inline-grid; place-items: center; width: 22px; height: 22px; margin-right: 8px; border-radius: 6px; background: var(--calm); color: var(--ink); font-size: 11px; font-weight: 750; line-height: 1; vertical-align: middle }
.who .id { display: block; font-weight: 400; font-size: 14px; color: var(--faint) }
.says { display: grid; gap: 8px }
.evidence { min-height: 42px; display: flex; align-items: center }
.thing [open] > summary .evidence { display: none }
.thing details { position: relative }
.thing [open] > summary { min-height: 0; padding-bottom: 0 }
.thing [open] .id { position: absolute }
.body { min-height: 136px; padding: 8px 0 14px; align-content: start }
.body > * { grid-column: 2; margin-bottom: 8px }
.body > .chart { position: absolute; top: 12px; right: 0; width: 420px }
.at-work { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 20px 40px } .at-work h3 { margin: 6px 0 4px; font-size: 16px; color: var(--quiet) }
.work { display: flex; align-items: flex-start; gap: 4px; padding: 12px 0; border-top: 1px solid var(--line) } .work > div { flex: 1; min-width: 0 } .work h4 { font-size: 16px; line-height: 1.35 } .work h4 a { color: inherit; text-decoration: none } .work h4 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.work .quiet { font-size: 14px } .far { margin-top: 6px; font-size: 16px } .far p { color: var(--quiet); font-size: 14px } .far svg { width: 16px; height: 16px; margin-right: 8px; vertical-align: -3px; fill: none; stroke-width: 2.4 }
.far { color: var(--quiet) } .work .is-working-now { color: var(--key); font-weight: 600 } .turning { stroke: currentColor } .work .is-held-now { color: var(--good); font-weight: 600 } .tick circle { fill: currentColor } .tick path { stroke: var(--page); stroke-width: 2 }
.far .proof { display: block; width: 100%; height: 8px; margin: 2px 0 6px } .proof path { stroke: var(--line); stroke-width: 6 } .proof .there { stroke: var(--key) }
@media (prefers-reduced-motion: no-preference) { .turning { animation: turning 3s linear infinite } } @keyframes turning { to { rotate: 1turn } }
.held { display: flex; gap: 10px } .held .mark { width: 20px; height: 20px }
.pick { margin-left: 10px; color: var(--faint); font-size: 14px }
.done { display: grid; grid-template-columns: 176px minmax(0, 1fr) auto; column-gap: 32px; align-items: center; min-height: 66px; padding: 12px 0 }
.done h3, .done p { grid-column: 2 } .done h3 { font-size: 16px; color: var(--quiet) } .done .choice { grid-column: 3; grid-row: 1 / span 2 }
.refused { width: 100% } .done .refused { grid-column: 2 / span 2 }
.hour { position: absolute; top: 0; right: 0; font-size: 13px; line-height: 19px; color: var(--ink); background: var(--page) }
.at { position: absolute; top: 22px; width: calc(100% / 36); height: 120px; border: 1px solid var(--key); border-radius: 4px; display: none; pointer-events: none }
[data-hour] .at { display: block }
.months { margin-top: 26px; max-width: 1000px }
.months > svg { display: block; width: 100%; overflow: visible }
.months text { fill: var(--quiet); font-size: 13px } .months .top-of { fill: var(--ink) }
.months rect { stroke: var(--page); stroke-width: 1.5px }
.again { fill: var(--away) } .new { fill: var(--edge) } .before { fill: var(--faint) } .months .row { fill: var(--ink) }
.months .all { fill: none; stroke: var(--edge) }
.months figcaption { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-top: 10px; font-size: 14px; color: var(--quiet) }
.months figcaption span { display: flex; align-items: center; gap: 8px }
.months figcaption svg { width: 12px; height: 12px }
.large { height: 166px }
.small { height: 41px }
@media (max-width: 1180px) {
  .thing summary, .thing .body { grid-template-columns: 120px minmax(0, 1fr) 300px; column-gap: 24px }
  .body > .chart { width: 300px }
  .large { --dot: 6.4px; --hole: 3.8px } .small { --dot: 6.4px; --hole: 3.8px }
}
@media (max-width: 820px) {
  .thing summary, .thing .body { grid-template-columns: minmax(0, 1fr); row-gap: 12px }
  .thing summary { padding: 18px 0 }
  .thing .body { row-gap: 0 }
  .done { grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px } .done h3, .done p { grid-column: 1 } .done .choice { grid-column: 2 } .done .refused { grid-column: 1 / span 2 }
  .who { display: flex; gap: 12px } .who .id { display: inline }
  .body { min-height: 0 }
  .body > * { grid-column: 1; min-width: 0 }
  .body > .chart { position: relative; top: 0; width: auto }
  .thing [open] .id { position: static }
}@media (max-width: 430px) { .top:has(.box) .logo { font-size: 0; gap: 0 } }
@media (max-width: 380px) { .top .bar { padding: 0 6px } }
`
