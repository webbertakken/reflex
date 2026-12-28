import { ACCOUNT_STYLE } from './account-style.ts'
import { Palette } from './palette.ts'
import { PROBLEM_STYLE } from './problem-style.ts'

type Motif = (typeof Palette)[keyof typeof Palette]

const named = (motif: Motif): string =>
  Object.entries(motif)
    .map(([name, colour]) => `--${name}:${colour}`)
    .join(';')

/** Where the page finds its typefaces. */
export type Faces = { readonly sentences: string; readonly mono: string }

const inOneLine = (style: string): string =>
  style
    .replaceAll(/\s+/g, ' ')
    .replaceAll(/ ?([{};,]) ?/g, '$1')
    .replaceAll(/: /g, ':')
    .replaceAll(';}', '}')
    .trim()

/** All that every page looks like: docs/specs/004-interface-design/parts.md. */
export const styleWith = ({ sentences, mono }: Faces): string =>
  inOneLine(`
@font-face { font-family: Figtree; font-weight: 300 900; font-display: optional; src: url(${sentences}) format("woff2") }
@font-face { font-family: Atkinson; font-weight: 200 800; font-display: optional; src: url(${mono}) format("woff2") }
:root { color-scheme: dark; ${named(Palette.dark)}; --mono: Atkinson, ui-monospace, monospace }
@media (prefers-color-scheme: light) { :root { color-scheme: light; ${named(Palette.light)} } }
@media print { :root { color-scheme: light; ${named(Palette.light)}; print-color-adjust: exact } .top nav, form { display: none } }

* { box-sizing: border-box; margin: 0; padding: 0 }
html { background: var(--page); color: var(--ink); font: 400 16px/1.45 Figtree, system-ui, sans-serif; -webkit-text-size-adjust: 100% }
body { max-width: 1440px; min-height: 100vh; margin: 0 auto; padding: 0 56px 56px; font-variant-numeric: tabular-nums }
ul { list-style: none }
button, summary { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; text-align: inherit; list-style: none }
summary::-webkit-details-marker { display: none }
b { font-weight: 600 }
main:focus { outline: none }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; border-radius: 4px }
.vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
.you { color: var(--you) } .good { color: var(--good) } .bad { color: var(--bad) }
.quiet { color: var(--quiet) } .faint { color: var(--faint) }

code, .words, .id { font-family: var(--mono) }
code { font-size: .93em; letter-spacing: -.04em; margin-right: .06em }
h3 code { font-size: .94em; letter-spacing: -.075em }

[data-one] .its { display: none }
.top { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 64px }
.logo { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 19px; letter-spacing: -.01em; color: inherit; text-decoration: none }
.logo svg { width: 30px; height: 30px; flex: none }
.logo .r { stroke: light-dark(#dc4434, #ff7466) } .logo .g { stroke: light-dark(#178a53, #4fd08f) } .logo .y { fill: light-dark(#c96f00, #ffb357) }
.top nav { display: flex; align-items: center; gap: 8px }
.bar { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; border-radius: 9px; color: var(--quiet); font-size: 15px; white-space: nowrap; text-decoration: none }
.bar:hover, .box { background: var(--raised) }
kbd { font: 400 13px var(--mono); color: var(--faint); border: 1px solid var(--edge); border-radius: 5px; padding: 0 6px }
.glass { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round }
.bar .wide { display: contents }
.since { position: relative }
.since ul { position: absolute; z-index: 2; right: 0; top: 46px; min-width: 100%; padding: 6px; border-radius: 9px; background: var(--raised); border: 1px solid var(--edge) }
.since .bar:hover { text-decoration: underline }

h1 { font-size: 44px; font-weight: 600; line-height: 1.14; letter-spacing: -.024em; margin: 12px 0 6px; text-wrap: balance; overflow-wrap: anywhere }
.below { font-size: 19px; color: var(--quiet) }
.below a:not(.fact), .more a { color: inherit; text-underline-offset: 5px }
.silent { margin-top: 8px; color: var(--quiet) }
h2 { font-size: 17px; font-weight: 600; line-height: 1.2; color: var(--quiet); margin: 24px 0 7px }
h3 { font-size: 23px; font-weight: 600; line-height: 1.28; letter-spacing: -.012em; text-wrap: pretty; overflow-wrap: anywhere }

.fact { color: var(--key); text-decoration: underline dotted 1.5px; text-underline-offset: 5px }
.fact:hover, .fact:focus-visible, .fact[aria-expanded] { text-decoration-style: solid }
.sheet { position: fixed; inset: auto; width: 340px; max-width: calc(100vw - 32px); padding: 14px 16px; border-radius: 9px; background: var(--raised); color: var(--ink); border: 1px solid var(--edge); position-area: bottom span-right; position-try-fallbacks: flip-inline, flip-block; margin: 8px 0; font-size: 15px; max-height: 60vh; overflow: auto }
.sheet:focus, article:focus { outline: none }
.row h3 a:not(.fact), a.id, .more-of { color: inherit; text-decoration: none }
.row h3 a:not(.fact) { display: inline-block; padding: 2px 0 }
.row h3 a:not(.fact):hover, a.id:hover { text-decoration: underline 1.5px; text-underline-offset: 4px; text-decoration-color: var(--faint) }
.more-of { color: var(--quiet); text-decoration: underline; text-underline-offset: 5px; display: inline-flex; align-items: center; min-height: 44px; padding: 0 6px }
.story { list-style: none }
.story li { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 14px; border-top: 1px solid var(--line); padding: 9px 0; overflow-wrap: anywhere }
.story q { white-space: pre-line }
article:not(.problem) { display: grid; gap: 10px; max-width: 640px; overflow-wrap: anywhere }
article .said q { white-space: pre-line }
article:not(.problem) > .choices { padding-top: 2px }
article:not(.problem) summary { min-height: 40px; width: fit-content; display: flex; align-items: center; gap: 8px; color: var(--quiet) }
article:not(.problem) summary::before { content: '+'; width: 1ch } article:not(.problem) [open] > summary::before { content: '−' }
article:not(.problem) summary:hover { text-decoration: underline }
main > article:not(.problem) { margin-top: 24px }
.row.why { align-items: start } .why > div { grid-column: 2 / -1; max-width: 620px } .why > .mark { margin-top: 3px } .why q { color: var(--ink) }

.thing summary, .thing .body { display: grid; grid-template-columns: 176px minmax(0, 1fr) 420px; column-gap: 32px }
.thing { border-top: 1px solid var(--line) }
.thing summary { padding: 12px 0; align-items: start; min-height: 66px }
.thing summary:hover h3 { text-decoration: underline 1.5px; text-underline-offset: 5px; text-decoration-color: var(--faint) }
.thing summary:focus-visible { outline: none }
.thing summary:focus-visible h3 { width: fit-content; outline: 2px solid var(--ink); outline-offset: 4px; border-radius: 3px }
.thing h3 .mark { margin-right: 10px; vertical-align: -1px }
.who { font-weight: 600; padding-top: 3px; overflow-wrap: anywhere }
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
.words { color: var(--quiet); overflow-wrap: anywhere }
.blank { font: 400 .86em var(--mono); color: var(--key); border: 1px dashed; border-radius: 5px; padding: 1px 7px }
.said { display: flex; gap: 12px; align-items: baseline; color: var(--ink) }
.said .mark { transform: translateY(3px) }
.words .blank { font-size: 1em }
q { quotes: "\\201C" "\\201D"; overflow-wrap: anywhere }

.mark { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 2 }
.mark .full, .mark path[d$="Z"] { fill: currentColor }
.held { display: flex; gap: 10px } .held .mark { width: 20px; height: 20px }

.choices { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding-top: 6px }
.choice { min-height: 44px; padding: 8px 17px; border-radius: 9px; border: 1.5px solid var(--edge); font-weight: 600; font-size: 15.5px }
a.choice { display: inline-flex; align-items: center; gap: 9px; text-decoration: none; color: inherit } .choice svg { width: 20px; height: 20px; flex: none; fill: currentColor }
.way-in { display: grid; justify-items: start; gap: 18px; max-width: 560px; margin: 12vh auto 0; overflow-wrap: anywhere } .way-in h1 { margin: 0 }
.foot { margin-top: 40px; font-size: 15px; color: var(--quiet) } .foot a { display: inline-block; padding: 10px 14px 10px 0; color: inherit; text-underline-offset: 5px }
.choice:hover { background: var(--raised) }
.choice.first { background: var(--you); border-color: var(--you); color: var(--on-you) }
.choice.first:hover { filter: brightness(1.08) }
.later { display: inline-flex; align-items: center; min-height: 44px; padding: 0 6px; color: var(--quiet); text-underline-offset: 5px }
.pick { margin-left: 10px; color: var(--faint); font-size: 14px }

.side { display: grid; grid-template-columns: minmax(0, 1fr) 580px; gap: 0 64px }
.side > :only-child { grid-column: 1 / -1 }
.row { display: grid; grid-template-columns: 16px minmax(0, 1fr) 170px; gap: 14px; align-items: center; min-height: 62px; border-top: 1px solid var(--line); padding: 9px 0 }
.row h3 { font-size: 16px; line-height: 1.36; letter-spacing: 0 }
.row p { line-height: 1.36; color: var(--quiet) }
.row .choices { padding-top: 2px }
.row .choice { min-height: 32px; padding: 3px 12px; font-size: 14px }
.done { display: grid; grid-template-columns: 176px minmax(0, 1fr) auto; column-gap: 32px; align-items: center; min-height: 66px; padding: 12px 0 }
.done h3, .done p { grid-column: 2 } .done h3 { font-size: 16px; color: var(--quiet) } .done .choice { grid-column: 3; grid-row: 1 / span 2 }
.refused { width: 100% } .done .refused { grid-column: 2 / span 2 }
[data-waiting] .choice { opacity: .6 }
.hour { position: absolute; top: 0; right: 0; font-size: 13px; line-height: 19px; color: var(--ink); background: var(--page) }
.at { position: absolute; top: 22px; width: calc(100% / 36); height: 120px; border: 1px solid var(--key); border-radius: 4px; display: none; pointer-events: none }
[data-hour] .at { display: block }
.chart { touch-action: pan-y }

.more { border-top: 1px solid var(--line); padding: 13px 0; color: var(--quiet) }

table { border-collapse: collapse; width: 100%; font-size: 16.5px } tbody th { overflow-wrap: anywhere }
th { font-weight: 400; font-size: 15px; color: var(--quiet); text-align: right; height: 34px; padding-left: 18px }
td { height: 36px; border-top: 1px solid var(--line); text-align: right; padding-left: 18px; color: var(--faint); white-space: nowrap }
tbody th { font-size: inherit; color: var(--ink); border-top: 1px solid var(--line) }
th:first-child { text-align: left; padding-left: 0 }
td .fact { white-space: nowrap }
tbody th a { color: inherit; display: inline-block; padding: 3px 0; text-decoration: none }
tbody th a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px; text-decoration-color: var(--faint) }
.narrow { display: none }

.months { margin-top: 26px; max-width: 1000px }
.months > svg { display: block; width: 100%; overflow: visible }
.months text { fill: var(--quiet); font-size: 13px } .months .top-of { fill: var(--ink) }
.months rect { stroke: var(--page); stroke-width: 1.5px }
.again { fill: var(--away) } .new { fill: var(--edge) } .before { fill: var(--faint) } .months .row { fill: var(--ink) }
.months .all { fill: none; stroke: var(--edge) }
.months figcaption { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-top: 10px; font-size: 14px; color: var(--quiet) }
.months figcaption span { display: flex; align-items: center; gap: 8px }
.months figcaption svg { width: 12px; height: 12px }

.find { display: flex; gap: 10px; max-width: 640px; margin: 16px 0 12px }
.find input { flex: 1; min-width: 0; min-height: 44px; padding: 0 14px; font: inherit; color: inherit; background: var(--raised); border: 1.5px solid var(--edge); border-radius: 9px }
.find input::placeholder { color: var(--faint); opacity: 1 }
.finder { inset: 56px 0 auto; margin: 0 auto; width: 680px; max-width: calc(100vw - 24px); max-height: calc(100dvh - 72px); overflow: auto; padding: 4px 20px 20px; border-radius: 14px; background: var(--page); color: inherit; border: 1px solid var(--edge) }
.finder::backdrop { background: rgb(0 0 0 / .45) }
.found { max-width: 880px }
.plain > div { grid-column: 2 }

.dots { display: block; width: 100%; --row: 10px; --dot: 7.4px; --hole: 4.6px }
.large { height: 166px }
.small { height: 41px }
.tiny { height: 31px; --row: 5px; --dot: 3.8px; --hole: 1.8px }
.dots svg path { fill: none; vector-effect: non-scaling-stroke; stroke-width: 1px }
.dots svg .came, .dots svg .missed, .dots svg .ahead { stroke-width: var(--dot); stroke-linecap: round; stroke-dasharray: 0 var(--row) }
.dots svg .came { stroke: var(--bad) } .dots svg .missed { stroke: var(--missed) } .dots svg .ahead { stroke: var(--ahead) }
.dots svg .hole { stroke: var(--page); stroke-width: var(--hole) } .dots svg .hole.then { stroke: var(--away) }
.dots svg path.away { fill: var(--away) }
.dots svg .foot { stroke: var(--line) } .dots svg .now { stroke: var(--faint); stroke-width: 1.5px }
.dots text { fill: var(--faint); font-size: 13px } .dots .v { font-family: var(--mono) }
.dots line { stroke: var(--ink); stroke-width: 1.8 } .unit { fill: var(--bad) }

@media (max-width: 1180px) {
  .side { grid-template-columns: minmax(0, 1fr); row-gap: 12px }
  .thing summary, .thing .body { grid-template-columns: 120px minmax(0, 1fr) 300px; column-gap: 24px }
  .body > .chart { width: 300px }
  .large { --dot: 6.4px; --hole: 3.8px } .small { --dot: 6.4px; --hole: 3.8px }
}
@media (max-width: 820px) {
  body { padding: 0 24px 40px }
  h1 { font-size: 31px; margin-bottom: 10px }
  .below { font-size: 17px }
  h2 { margin-top: 30px }
  h3 { font-size: 21px }
  .thing summary, .thing .body { grid-template-columns: minmax(0, 1fr); row-gap: 12px }
  .thing summary { padding: 18px 0 }
  .thing .body { row-gap: 0 }
  .story li { grid-template-columns: minmax(0, 1fr); gap: 0 }
  .done { grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px } .done h3, .done p { grid-column: 1 } .done .choice { grid-column: 2 } .done .refused { grid-column: 1 / span 2 }
  .bar { padding: 0 11px }
  .who { display: flex; gap: 12px } .who .id { display: inline }
  .body { min-height: 0 }
  .body > * { grid-column: 1; min-width: 0 }
  .body > .chart { position: relative; top: 0; width: auto }
  .thing [open] .id { position: static }
  .row { grid-template-columns: 16px minmax(0, 1fr) } .row > .dots { grid-column: 2 }
  .row .choice, .bar { min-height: 44px }
  td { height: 46px; white-space: normal; line-height: 1.3 } td, th { padding-left: 7px } table { font-size: 14.5px } th { font-size: 14px }
  .of, .wide, .bar .wide { display: none } .narrow { display: list-item }
  .sheet { inset: auto 0 0; position-area: none; width: 100%; max-width: none; margin: 0; border-radius: 14px 14px 0 0; padding: 22px 24px 30px; font-size: 16px }
}
@media (prefers-reduced-motion: no-preference) {
  .sheet { transition: opacity .15s, translate .15s } @starting-style { .sheet:popover-open { opacity: 0; translate: 0 6px } }
}`)

/** What the page of a problem looks like besides, which no other page has to bring. */
export const styleOfProblem = inOneLine(PROBLEM_STYLE)

/** The same of an account. */
export const styleOfAccount = inOneLine(ACCOUNT_STYLE)
