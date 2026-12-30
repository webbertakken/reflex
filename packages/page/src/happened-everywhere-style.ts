import { FACE_STYLE } from './face-style.ts'

/** How all projects look among each other, and everything by when it came: docs/specs/004-interface-design/pages.md. */
export const EVERYWHERE_STYLE = `
${FACE_STYLE}
.ends { display: flex; justify-content: space-between; font-size: 13px; color: var(--faint) } .over { margin: 0 0 4px auto; width: 36% }
.everywhere > li { display: grid; grid-template-columns: 48px 210px minmax(0, 1fr) 36%; gap: 6px 22px; align-items: center; border-top: 1px solid var(--line); padding: 18px 26px 18px 0; position: relative }
.everywhere > li:hover { background: linear-gradient(90deg, transparent, var(--raised) 12%, var(--raised) 88%, transparent) } .everywhere h2 a::after { content: ''; position: absolute; inset: 0 } .everywhere h2 a:focus-visible { outline: none } .everywhere > li:has(h2 a:focus-visible) { outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 6px }
.everywhere > li::after { content: ''; position: absolute; right: 6px; top: 32px; width: 8px; height: 8px; border: solid var(--quiet); border-width: 2px 2px 0 0; transform: rotate(45deg); pointer-events: none } .everywhere > li:hover::after { border-color: var(--ink) } .everywhere .tells a { position: relative; text-decoration: underline 1px var(--faint); text-underline-offset: 5px } .everywhere .tells a:hover { text-decoration-color: currentColor }
.everywhere .face { align-self: start } .everywhere .named { align-self: start } .everywhere h2 { font-size: 21px; margin: 0; color: var(--ink) } .everywhere a { color: inherit; text-decoration: none } .everywhere a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.everywhere .vital { font-size: 15px; color: var(--quiet); margin-top: 6px; line-height: 1.3 } .everywhere .vital b { font-size: 28px; letter-spacing: -.02em; font-weight: 650; color: var(--ink) } .everywhere .vital .turn { display: block }
.tells { color: var(--quiet); display: grid; gap: 3px } .tale-of { font-size: 21px; line-height: 1.25; font-weight: 650; color: var(--ink); overflow-wrap: anywhere }
.and-also { display: grid; gap: 2px; margin-top: 6px } .and-also li { display: flex; flex-wrap: wrap; gap: 0 10px; align-items: center; min-height: 28px } .and-also .kick { font-size: 14px } .and-also li:has(> .shape) { flex-wrap: nowrap; align-items: baseline } .and-also a { min-width: 0 }
.everywhere .cols { height: 64px }
.hours-of > ul { display: grid; gap: 26px } .hours-of h2 { font-size: 18px; margin: 0; color: var(--ink) } .hours-of h2 b { font-size: 21px }
.hours-of li > a, .hours-of li > div, .hours-of h2 a { display: grid; grid-template-columns: 300px minmax(0, 1fr) 84px; gap: 0 20px; align-items: center; min-height: 30px; color: inherit; text-decoration: none } .hours-of a:hover .nm { text-decoration: underline 1.5px; text-underline-offset: 4px } .hours-of .nm { overflow-wrap: anywhere; line-height: 1.25 } .hours-of b { text-align: right }
.hours-of li li { color: var(--quiet); font-size: 15px } .hours-of li li b { color: var(--ink) } .hours-of .rest { padding: 2px 0 } .hours-of .over { width: calc(100% - 424px); margin: 0 104px 8px auto }
.strip { display: block; width: 100%; height: 18px } .whole-row .strip { height: 28px } .strip path { fill: none; stroke: var(--ahead); stroke-width: 10; } .strip .s0 { stroke: var(--away) } .strip .s1 { opacity: .4 } .strip .s2 { opacity: .7 } .strip.uneven .s4 { stroke: var(--ink) }
@media (max-width: 1100px) { .everywhere > li { grid-template-columns: 48px 180px minmax(0, 1fr) } .everywhere .cols { grid-column: 1 / -1 } .over { width: 100% } }
@media (max-width: 820px) {
  .everywhere > li { grid-template-columns: 44px minmax(0, 1fr); gap: 8px 12px } .everywhere .named { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; align-items: baseline } .everywhere .vital { text-align: right; margin: 0 } .everywhere .tells { grid-column: 1 / -1 } .everywhere a, .and-also li { min-height: 32px }
  .hours-of li > a, .hours-of li > div, .hours-of h2 a { grid-template-columns: minmax(0, 1fr) auto; min-height: 44px; padding: 3px 0 } .hours-of .strip { grid-column: 1 / -1; grid-row: 2; height: 14px } .hours-of .whole-row .strip { height: 22px } .hours-of .over { width: 100%; margin: 0 0 6px }
}`
