import { RANKING_STYLE } from './ranking-style.ts'

/** How the answers look, and what else is told beside them: docs/specs/004-interface-design/parts.md, "The answers". */
export const ANSWERS_STYLE = `
${RANKING_STYLE}
.came-for { margin-top: 34px } .came-for h2 { font-size: 21px; color: var(--ink) } .came-for h2 span { font-size: 14px; font-weight: 400; color: var(--faint); margin-left: 8px }
.answers h2, .others h2 { font-size: 21px; color: var(--ink) } .answers { margin-top: 34px }
.whole { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 64px }
.whole > li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 20px; align-content: start; border-top: 1px solid var(--line); padding: 16px 0 20px }
.asked h3 { font-size: 18px } .asked h3 a { color: inherit; text-decoration: none } .asked h3 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px } .asked .shape, .briefly .shape { margin-left: 9px }
.asked p { color: var(--quiet); font-size: 16px; line-height: 1.35 }
.says .of { color: var(--quiet); font-size: 15px; margin-right: 8px } .by-few { grid-column: 1 / -1; font-size: 14px; color: var(--quiet) }
.says { text-align: right } .says b { display: block; font-size: 32px; line-height: 1.05; letter-spacing: -.02em; font-weight: 650 }
.whole .cols, .parts, .made-of, .its-steps { grid-column: 1 / -1 } .its-steps { margin-top: 8px; color: var(--quiet) } .its-steps b { color: var(--ink) } .whole .cols { height: 44px; margin-top: 10px }
.parts { display: block; width: 100%; height: 12px; margin-top: 12px; border-radius: 3px } .parts .rest { fill: var(--calm) }
.p0 { fill: var(--ink); background: var(--ink) } .p1 { fill: var(--ahead); background: var(--ahead) } .p2 { fill: var(--edge); background: var(--edge); opacity: .6 }
.made-of { display: flex; flex-wrap: wrap; gap: 2px 22px; margin-top: 8px; font-size: 15px; color: var(--quiet) }
.made-of a, .made-of li > span { display: flex; align-items: center; gap: 7px; color: inherit; text-decoration: none; min-height: 28px } .made-of a:hover span { text-decoration: underline } .made-of b { color: var(--ink) } .made-of i { width: 10px; height: 10px; border-radius: 2px; flex: none }
.briefly { columns: 3; column-gap: 48px; margin-top: 8px; border-top: 1px solid var(--line); padding-top: 8px }
.briefly a { display: grid; grid-template-columns: minmax(0,1fr) auto 124px; gap: 10px; align-items: baseline; min-height: 34px; color: inherit; text-decoration: none; break-inside: avoid } .briefly a:hover span:first-child { text-decoration: underline } .briefly .turn { text-align: right }
.others { columns: 2; column-gap: 64px; margin-top: 30px } .others > section { break-inside: avoid; margin: 0 0 30px }
.timings li { border-top: 1px solid var(--line) } .timings a { display: grid; grid-template-columns: minmax(0, 1fr) auto 140px; gap: 0 18px; align-items: center; min-height: 52px; color: inherit; text-decoration: none } .timings b { font-size: 24px } .timings .turn:not(:empty) { grid-column: 2 / -1 }
.rated { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px } .rated.good { color: var(--good) } .rated.fair { color: var(--warning) } .rated.bad { color: var(--bad) } .shape.fair { width: 9px; height: 9px; background: currentColor; transform: rotate(45deg) }
.told h2 { font-size: 21px; color: var(--ink); margin: 4px 0 8px } .told section + .errors-came { margin-top: 14px } .told .errors-came + section { margin-top: 26px }
.errors-came { color: var(--quiet) } .errors-came li { padding: 7px 0 } .errors-came li a { color: var(--ink); font-weight: 600; text-underline-offset: 4px }
@media (max-width: 1100px) { .briefly { columns: 2 } }
@media (max-width: 820px) { .told { margin-top: 28px } .whole { grid-template-columns: minmax(0, 1fr) } .others, .briefly { columns: 1 } .says b { font-size: 28px } .timings a { grid-template-columns: minmax(0, 1fr) auto; padding: 8px 0 } .timings .rated { grid-column: 2 } .made-of a, .made-of li > span { min-height: 32px } }`
