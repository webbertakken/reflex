import { FACE_STYLE } from './face-style.ts'

/** How the first page looks: docs/specs/004-interface-design/pages.md, "The lanes". */
export const LANES_STYLE = `
.board { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 0 56px; align-items: start; margin-top: 22px }
.board > :only-child { grid-column: 1 / -1 }
.board h2 { margin: 0 0 10px; font-size: 18px; color: var(--ink) }
.lanes h2 { position: relative }
.lanes h2 small { font-size: 14px; font-weight: 400; color: var(--quiet) } .vital i { font-size: 14px; font-style: normal; font-weight: 400; letter-spacing: 0; color: var(--quiet) }
.lane { position: relative; display: grid; grid-template-columns: 48px 168px 184px minmax(0, 1fr); gap: 6px 18px; align-items: center; padding: 16px 0; border-top: 1px solid var(--line) }
.lane:hover { background: linear-gradient(90deg, transparent, var(--raised) 12%, var(--raised) 88%, transparent) }
${FACE_STYLE}
.lane h3 { font-size: 21px } .lane h3 a { color: inherit; text-decoration: none }
.lane h3 a::after { content: ''; position: absolute; inset: 0 }
.lane h3 a:focus-visible { outline: none } .lane:has(a:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 6px }
h1 a.you { text-decoration: underline 2px; text-underline-offset: 8px } h1 a.you:hover { text-decoration-thickness: 4px }
.named, .vital { grid-row: span 2 }
.health { display: inline-flex; align-items: center; gap: 7px; font-weight: 600; font-size: 16px }
.health svg { width: 14px; height: 14px; fill: currentColor; flex: none } .health .open { fill: none; stroke: currentColor; stroke-width: 2.4 }
.is-failing { color: var(--bad) } .is-has-errors { color: var(--warning) } .is-in-repair { color: var(--key) } .is-well { color: var(--good) } .is-silent, .is-no-answer, .is-had-errors, .is-over-budget { color: var(--quiet) }
.vital { line-height: 1.25; font-size: 15px; color: var(--quiet) }
.vital b { display: block; font-size: 34px; line-height: 1; letter-spacing: -.02em; color: var(--ink); font-weight: 650 }
.vital small { display: block; font-size: 14px; color: var(--faint) } .vital svg { width: 11px; height: 11px; margin-right: 5px; fill: currentColor }
.beat { display: block; width: 100%; height: 32px }
.beat path { stroke: var(--ahead); stroke-width: 7; fill: none } .beat .floor { stroke: var(--line); stroke-width: 2 } .beat .wrong { stroke: var(--bad) } .beat .mended { stroke: var(--good); stroke-dasharray: 3 2 }
.beat .now { stroke: var(--ink) }
.legend { display: flex; flex-wrap: wrap; gap: 2px 18px; font-size: 14px; color: var(--quiet) } .legend .beat { display: inline-block; width: 10px; height: 12px; margin-right: 7px; vertical-align: -1px }
.lanes { position: relative } @media (min-width: 821px) { .lanes .legend { position: absolute; top: 3px; right: 0 } }
.why { font-size: 15.5px; line-height: 1.36; color: var(--quiet) }
.yours { border-radius: 16px; background: var(--raised); padding: 18px 20px 6px }
.yours section + section { margin-top: 18px }
.yours .thing summary, .yours .body { display: block } .yours .thing summary { min-height: 0; padding: 13px 0 }
.yours .thing h3 { font-size: 18px } .yours .thing [open] h3 { font-size: 23px }
.yours .who { padding: 0; font-size: 14px; color: var(--quiet); display: flex; align-items: center; gap: 0 } .yours .who .id { display: inline; position: static; margin-left: 6px }
.yours .says { gap: 4px } .yours summary .evidence, .yours .body > .chart { display: none }
.yours .body { min-height: 0; padding: 0 0 12px }
.goes-on section > ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px } .goes-on > section { margin-top: 26px } .goes-on h2 { font-size: 18px; color: var(--ink) }
.goes-on .more { grid-column: 1 / -1 }
@media (max-width: 1180px) {
  .board { grid-template-columns: minmax(0, 1fr); row-gap: 28px }
}
@media (max-width: 820px) {
  .lane { grid-template-columns: 44px minmax(0, 1fr) auto; gap: 8px 12px } .face { width: 44px; height: 44px; grid-row: auto }
  .named, .vital { grid-row: auto } .vital { text-align: right; font-size: 14px } .vital b { font-size: 28px } .vital small { font-size: 13px }
  .beat, .why { grid-column: 1 / -1 }
  .yours { margin: 0 -12px; padding: 16px 12px 4px }
  .goes-on section > ul { grid-template-columns: minmax(0, 1fr) }
}`
