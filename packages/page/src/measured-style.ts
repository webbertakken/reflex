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
.kick { gap: 9px } .kick .id { margin-left: auto; font-weight: 400; font-size: 14px; color: var(--faint) } main > .kick { margin-top: 14px; justify-content: flex-start } main > .kick .id { margin-left: 6px } main > .kick + h1 { margin-top: 4px }
.below { text-wrap: pretty; overflow-wrap: anywhere } .kick.faint { color: var(--quiet) }

.news { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: 0 64px; margin-top: 26px } .news > :only-child { grid-column: 1 / -1 }
.lead h2 a { color: inherit; text-decoration: none } .lead h2 a:hover { text-decoration: underline 2px; text-underline-offset: 5px }
.huge { font-size: 84px } .huge small { font-size: 30px; letter-spacing: 0; margin-left: -.1em }
.was { font-size: 17px } .was a { color: inherit; text-underline-offset: 4px; display: inline-block; padding: 2px 0 }
.decision > .quiet { margin-top: 12px } .decision b { color: var(--ink) } .decision .huge { color: var(--bad) }

.also .decision { padding-bottom: 16px } .also .decision > a { padding-bottom: 10px } .also .decision > .choices { margin-top: 4px }
.also .rounds { grid-column: 2; grid-row: 1 / 4; height: 62px; align-self: center }

.groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 64px; align-items: start } .group { border-top: 1px solid var(--line) }
.group summary { display: grid; grid-template-columns: 14px 150px minmax(0, 1fr) 116px; gap: 14px; align-items: center; min-height: 56px } .group summary > :last-child { text-align: right; font-size: 15px } .group .rounds { height: 34px } .group summary:hover .nm { text-decoration: underline; text-underline-offset: 4px }
.of-group { padding-bottom: 14px } .of-group a { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; gap: 10px; align-items: baseline; padding: 6px 0; color: inherit; text-decoration: none } .of-group .nm { overflow-wrap: anywhere } .of-group small { margin-left: 9px; font-size: 14px; color: var(--quiet) } .of-group .no { font-weight: 400; text-align: right; white-space: nowrap }

.one { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: 0 64px; margin-top: 14px; align-items: start } .one > :only-child { grid-column: 1 / -1 } .one td small { display: block; font-size: 13px } .one > section > h2, .one > div > section:first-child > h2 { margin-top: 18px }
@media (max-width: 1100px) { .news, .one { grid-template-columns: minmax(0, 1fr) } .also { margin-top: 22px } .also li:first-child { border-top: 1px solid var(--line) } .also li:first-child a { padding-top: 14px } }
@media (max-width: 820px) {
  .top .bar { padding: 0 9px } .top kbd { display: none }
  .lead h2 { font-size: 26px } .tale { flex-wrap: wrap } .huge { font-size: 58px } .huge small { font-size: 22px } .also a { grid-template-columns: minmax(0, 1fr) } .also .rounds { grid-column: 1; grid-row: auto; height: 44px; margin-top: 10px }
  .groups { grid-template-columns: minmax(0, 1fr) } .group summary { grid-template-columns: 14px 108px minmax(0, 1fr) 72px; gap: 10px } .of-group a { padding: 10px 0 } .of-group small { display: block; margin: 0 }
}`
