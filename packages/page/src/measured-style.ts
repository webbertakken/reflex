/** What a line of rounds looks like, on whichever page it is: docs/specs/015-measurements/measurements.md. */
export const ROUNDS_STYLE = `
.body:has(.rounds-of) { min-height: 290px }
.evidence .rounds { height: 40px } .row > .rounds { height: 31px }
.rounds { display: block; width: 100%; overflow: visible } .rounds path { fill: none; vector-effect: non-scaling-stroke; stroke-linecap: round; stroke-width: 4 }
.rounds .budget { stroke: var(--quiet); stroke-width: 1.2; stroke-dasharray: 5 4; stroke-linecap: butt } .rounds .began { stroke: var(--key); stroke-width: 1.4; stroke-linecap: butt }
.rounds .middle { stroke: var(--quiet); stroke-width: 2; stroke-linecap: butt; opacity: .75 }
.rounds .under { stroke: var(--faint); stroke-width: 3 } .rounds .in { stroke: var(--ink) } .rounds .over { stroke: var(--bad); stroke-width: 6 } .rounds .apart { stroke: var(--quiet); stroke-width: 8 } .rounds .hole { stroke: var(--page); stroke-width: 4.5 }
.large { display: block; width: 100%; overflow: visible } .large .under { stroke-width: 5 } .large .in { stroke-width: 6 } .large .over { stroke-width: 9 } .large .apart { stroke-width: 10 } .large .hole { stroke-width: 6 }
.large .crowded .in, .large .crowded .under { stroke-width: 3 } .large .crowded .over { stroke-width: 5 }
.rounds-of { display: grid; grid-template-columns: 78px minmax(0, 1fr); min-width: 0; margin-top: 8px } .rounds-of.free { grid-template-columns: minmax(0, 1fr) } .rounds-of > p { grid-column: 1 / -1 }
.its-budget { width: 78px } .its-budget text { fill: var(--quiet); font-size: 13px } .large text { fill: var(--key); font: 13px var(--mono) } .large > .rounds { border: 0 }
.ends { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 14px; border-top: 1px solid var(--line); padding-top: 7px; font-size: 14px; color: var(--faint) } .key { display: flex; flex-wrap: wrap; gap: 0 14px; color: var(--quiet) } .key > span { display: flex; align-items: center; gap: 7px }
.key i { width: 9px; height: 9px; border-radius: 50%; background: var(--ink) } .key .over { width: 11px; height: 11px; background: var(--bad) } .key .under { width: 6px; height: 6px; background: var(--faint) } .key .apart { background: none; border: 2px solid var(--quiet) } .key .middle { width: 14px; height: 2px; border-radius: 0; background: var(--quiet) }
@media (max-width: 820px) { .body:has(.rounds-of) { min-height: 0 } .ends .key { order: 3; width: 100% } .row > .rounds { grid-column: 2 } }`

/** What the pages of what is measured look like besides their news: docs/specs/015-measurements/measurements.md. */
export const MEASURED_STYLE = `
.sign { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round } .sign .full { fill: currentColor; stroke: none }
.dot { width: 6px; height: 6px; margin: 4px; flex: none; align-self: center; border: 2px solid; border-radius: 50% } .dot.full { background: currentColor }
.below { text-wrap: pretty; overflow-wrap: anywhere }

main:has(.measured) h1 { font-size: 56px; letter-spacing: -.03em; line-height: 1.04 } main:has(.measured) .below { font-size: 21px }
.measured { margin-top: 26px } .measured > * + * { margin-top: 26px }
.measured h2 { font-size: 21px; margin: 0; color: var(--ink) } .yours { border-radius: 16px; background: var(--raised); padding: 18px 20px 4px } .turn { padding: 0 20px } .yours h2 { color: var(--you) }
.thing-of { display: grid; grid-template-columns: minmax(0, 1fr) 160px minmax(0, 1.25fr); gap: 0 28px; grid-template-rows: auto 1fr; padding: 18px 0 } .turn .thing-of { border-top: 1px solid var(--line) } .thing-of + .thing-of { border-top: 1px solid var(--edge) } .turn h2 + ul { margin-top: 8px }
.what h3 { font-size: 21px; line-height: 1.2; color: var(--ink) } .what h3 a { color: inherit; text-decoration: none; padding: 2px 0 } .what h3 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px } .what .sign, .what .dot { margin-right: 9px } .what h3 .id { margin-left: 10px; font: 400 14px Figtree, system-ui, sans-serif; color: var(--quiet); white-space: nowrap } .what > p { margin-top: 5px; text-wrap: pretty }
.small { font-size: 14px; color: var(--quiet); line-height: 1.4 } .what .small span { display: block } .shows { grid-area: 1 / 3 / span 2 }
.much b { display: block; white-space: nowrap; font-size: 34px; line-height: 1; letter-spacing: -.02em; font-weight: 650 } .much small { font-size: 16px; letter-spacing: 0; font-weight: 600 } .much span { display: block; margin-top: 6px; font-size: 14px; color: var(--quiet) } .first .much b { font-size: 64px; letter-spacing: -.04em } .first .much small { font-size: 21px }
.first .what h3 { font-size: 26px } .measured .choices .full:not(.first) { display: block } .measured .choices .full:not(.first) b { margin-right: 8px } .to-do { grid-area: 2 / 1 / auto / span 2; margin-top: 14px } .shows .rounds-of, .to-do .choices { margin: 0 } .to-do .choices { padding: 0 } .to-do .quiet { font-size: 14px; margin-bottom: 8px }
.ruler svg { display: block; width: 100%; height: 26px; overflow: visible } .ruler path { fill: none; vector-effect: non-scaling-stroke } .ruler .track { stroke: var(--line); stroke-width: 14 } .ruler .far { stroke: var(--quiet); stroke-width: 14 } .ruler .at-most { stroke: var(--faint); stroke-width: 14; stroke-dasharray: 2 4 } .ruler .beyond { stroke: var(--bad); stroke-width: 14 }
.ruler .limit { stroke: var(--ink); stroke-width: 2.5 } .ruler p { font-size: 14px; color: var(--quiet); text-align: center; line-height: 1.3; margin-top: 3px }
.yours .ruler .track { stroke: var(--edge) } .well h2 { display: flex; align-items: center; gap: 9px } .well .of-group { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 64px; margin-top: 8px }
.turned li { display: flex; padding: 6px 0 } .turned .sign { margin: 4px 10px 0 0 } .turned a { color: inherit; font-weight: 600; text-underline-offset: 4px }
.again { padding: 0 20px } .again li, .fold li { padding: 3px 0 } .fold { padding: 0 20px } .fold > p { margin: 8px 0; max-width: 80ch }
.groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 64px; align-items: start; margin-top: 14px } .groups h3 { font-size: 16px; display: flex; align-items: center; gap: 9px; border-bottom: 1px solid var(--line); padding-bottom: 6px } .groups h3 small { font-size: 14px; font-weight: 400; color: var(--quiet) }
.of-group { padding-bottom: 8px } .of-group a { display: grid; grid-template-columns: 14px minmax(0, 1fr) 130px 136px; gap: 10px; align-items: center; padding: 6px 0; color: inherit; text-decoration: none } .of-group a:hover .nm { text-decoration: underline; text-underline-offset: 4px } .of-group .nm { overflow-wrap: anywhere } .of-group small { margin-left: 9px; font-size: 14px; color: var(--quiet) } .of-group .no { font-weight: 400; text-align: right; white-space: nowrap }

.alone { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 20px 56px; padding: 4px 0 18px } .alone > :only-child { max-width: 900px } .alone .much { display: flex; align-items: baseline; gap: 14px; margin-bottom: 12px } .alone .much b { font-size: 64px; letter-spacing: -.04em } .alone .much small { font-size: 21px } .alone .much span { font-size: 21px } .alone .choices { margin: 10px 0 } .alone h2 + .quiet { margin-top: 8px } .alone a { color: inherit; text-underline-offset: 4px }
.stretches { list-style: none; display: flex; flex-wrap: wrap; gap: 10px 56px; margin: 14px 0 10px } .stretches li { position: relative } .stretches li:not(:last-child)::after { content: '→'; position: absolute; right: -38px; top: 3px; font-size: 21px; color: var(--faint) } .stretches b { display: block; font-size: 26px; line-height: 1.2; letter-spacing: -.02em } .stretches span { font-size: 14px; color: var(--quiet) }
.is-known { margin-top: 16px } .is-known li { padding: 7px 0; border-top: 1px solid var(--line) } .fold td small { display: block; font-size: 13px }
.of-group .ruler { display: block; width: 100%; height: 16px } .of-group .ruler path { stroke-width: 7 } .of-group .ruler .limit { stroke-width: 2 }
@media (max-width: 1100px) { .alone { grid-template-columns: minmax(0, 1fr) } .thing-of { grid-template-columns: minmax(0, 1fr) auto; row-gap: 14px } .shows, .to-do { grid-area: auto / 1 / auto / -1 } }
@media (max-width: 820px) {
  .top .bar { padding: 0 9px } .top kbd { display: none }
  main:has(.measured) h1 { font-size: 40px } main:has(.measured) .below { font-size: 17px } .groups { grid-template-columns: minmax(0, 1fr) } .of-group a { padding: 10px 0; grid-template-columns: 14px minmax(0, 1fr) 40px 140px; gap: 8px } .of-group small { display: block; margin: 0 }
  .yours, .turn, .again, .fold { padding-left: 14px; padding-right: 14px; margin-left: -14px; margin-right: -14px } .thing-of, .well .of-group { grid-template-columns: minmax(0, 1fr) } .much { display: flex; align-items: end; gap: 14px } .much span { margin: 0; line-height: 1.35 }
}`
