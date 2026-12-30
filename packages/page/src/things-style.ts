/** Choices under each other, each of which says what comes of it. */
export const IN_FULL = `.in-full { display: grid; gap: 8px; padding-top: 12px } .choices .full { display: grid; gap: 2px; align-content: center; width: 100%; min-height: 48px; padding: 9px 14px; border: 1.5px solid var(--edge); border-radius: 9px; font-size: 16px; line-height: 1.35; text-align: left; text-decoration: none } .full b { font-weight: 600; color: var(--ink) } .full span { font-size: 14px; font-weight: 400; color: var(--quiet) } .full.later:hover { background: var(--raised) } .full.first :is(b, span) { color: inherit } .choices .full:not(.first) { display: flex; flex-wrap: wrap; align-items: baseline; align-content: center; gap: 0 10px; min-height: 44px; padding: 6px 14px }`

/** How things to decide, what was done and the months look: docs/specs/004-interface-design/parts.md. */
export const THINGS_STYLE = `
td a:not(.fact) { color: inherit; text-underline-offset: 5px }
.thing { position: relative; border-top: 1px solid var(--line); padding: 12px 0 }
.thing summary:hover h3 { text-decoration: underline 1.5px; text-underline-offset: 5px; text-decoration-color: var(--faint) }
.thing summary:focus-visible { outline: none }
.thing summary:focus-visible h3 { width: fit-content; outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 3px }
.thing > [hidden] { display: none } .thing h3 { font-size: 16px } .thing.is-in-full h3 { font-size: 21px }
.how .mark { margin: 0 5px 0 0; vertical-align: -2px }
.choose { position: relative; gap: 8px 10px; padding: 10px 0 0 } .choose p { font-size: 14px; line-height: 1.4; color: var(--quiet) } .choose a { font-size: 14px }
.more-of { position: absolute; top: 1px; right: 0; display: inline-flex; align-items: center; min-height: 44px; font-size: 14px; color: var(--quiet); text-underline-offset: 5px } .body .more-of, :is(.choose, .in-full) ~ .more-of { position: static; margin: 0 }
.is-one-line summary::after { content: ''; position: absolute; top: 19px; right: 4px; width: 8px; height: 8px; border: solid var(--quiet); border-width: 0 2px 2px 0; transform: rotate(45deg) } .is-one-line [open] summary::after { transform: translateY(4px) rotate(-135deg) } .is-one-line summary:hover::after { border-color: var(--ink) } .is-one-line:not(:has([open])):hover { background: linear-gradient(90deg, transparent, var(--raised) 12%, var(--raised) 88%, transparent) } .works { font-size: 14px; color: var(--quiet); padding-bottom: 8px }
.waits { position: absolute; top: 12px; right: 24px; font-size: 14px; color: var(--quiet) } .is-one-line summary:not(:has(.who)) { padding-right: 174px } .thing .who { padding-right: 104px } .is-one-line .who { padding-right: 174px }
:is(.is-small, .is-one-line) .choose .choice { min-height: 36px; padding: 5px 12px; font-size: 14px }
.choose > div { flex: none } .choose > div > p { position: absolute; z-index: 2; top: 100%; left: 0; width: max-content; max-width: 100%; margin: 2px 0 0; padding: 8px 12px; border-radius: 9px; border: 1px solid var(--edge); background: var(--page); color: var(--ink); opacity: 0; pointer-events: none }
.choose > div:is(:hover, :focus-within) > p { opacity: 1 } [data-hushed] .choose > div > p { opacity: 0 }
${IN_FULL}
.brief { font-size: 14px } .thing [open] .brief { display: none } .thing [open] ~ .choose > div > p, .body .choose > div > p { position: static; width: auto; min-width: 0; padding: 0; border: 0; background: none; color: var(--quiet); opacity: 1; pointer-events: auto }
.thing [open] ~ .choose > div, .body .choose > div { display: flex; flex: 1 0 100%; gap: 14px; align-items: center } .thing [open] ~ .choose > div > p, .body .choose > div > p { flex: 1; margin: 0 }
.who { display: flex; align-items: center; margin-bottom: 4px; font-size: 14px; color: var(--quiet); overflow-wrap: anywhere }
.face.small { display: inline-grid; place-items: center; width: 22px; height: 22px; margin-right: 8px; border-radius: 6px; background: var(--calm); color: var(--ink); font-size: 11px; font-weight: 750; line-height: 1; vertical-align: middle }
.who .id { margin-left: 8px; color: var(--faint) }
.says { display: grid; gap: 4px }
.body > * { margin-top: 8px }
.at-work { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 20px 40px } .at-work h3 { margin: 6px 0 4px; font-size: 16px; color: var(--quiet) }
.work { display: flex; align-items: flex-start; gap: 4px; padding: 12px 0; border-top: 1px solid var(--line) } .work > div { flex: 1; min-width: 0 } .work h4 { font-size: 16px; line-height: 1.35 } .work h4 a { color: inherit; text-decoration: none } .work h4 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.work .quiet { font-size: 14px } .far { margin-top: 6px; font-size: 16px } .far p { color: var(--quiet); font-size: 14px } .far svg { width: 16px; height: 16px; margin-right: 8px; vertical-align: -3px; fill: none; stroke-width: 2.4 }
.far { color: var(--quiet) } .work .is-working-now { color: var(--key); font-weight: 600 } .turning { stroke: currentColor } .work .is-held-now { color: var(--good); font-weight: 600 } .tick circle { fill: currentColor } .tick path { stroke: var(--page); stroke-width: 2 }
.far .proof { display: block; width: 100%; height: 8px; margin: 2px 0 6px } .proof path { stroke: var(--line); stroke-width: 6 } .proof .there { stroke: var(--key) }
@media (prefers-reduced-motion: no-preference) { .turning { animation: turning 3s linear infinite } } @keyframes turning { to { rotate: 1turn } }
.held { display: flex; gap: 10px } .held .mark { width: 20px; height: 20px }
.pick { margin-left: 10px; color: var(--faint); font-size: 14px }
.done { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; align-items: center; min-height: 42px }
.done h3, .done p { grid-column: 1 } .done h3 { font-size: 16px; color: var(--quiet) } .done .choice { grid-column: 2; grid-row: 1 / span 2 }
.refused { width: 100% } .done .refused { grid-column: 1 / span 2 }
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
  .large { --dot: 6.4px; --hole: 3.8px } .small { --dot: 6.4px; --hole: 3.8px }
}
@media (max-width: 820px) {
  .thing .choose .choice { min-height: 44px; padding: 5px 12px; font-size: 14px } .choose { gap: 8px }
}@media (max-width: 430px) { .top:has(.box) .logo { font-size: 0; gap: 0 } }
@media (max-width: 380px) { .top .bar { padding: 0 6px } }
`
