/** How what was found looks, on its page and in the sheet over any other: docs/specs/004-interface-design/parts.md, "Find". */
export const FOUND_STYLE = `
.found .face { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; background: var(--calm); font-size: 18px; font-weight: 750 } .found svg.face { background: none; border-radius: 0 }
.found .face.small { display: inline-grid; width: 16px; height: 16px; border-radius: 4px; font-size: 9px; vertical-align: -3px; margin-right: 6px }
.found h2 { display: flex; justify-content: space-between; font-size: 16px; color: var(--ink); margin: 24px 0 6px }
.hit { position: relative; display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; gap: 0 16px; align-items: center; min-height: 60px; padding: 9px 0; border-top: 1px solid var(--line) }
.hit:hover, .hit:focus-within { background: linear-gradient(90deg, transparent, var(--raised) 12%, var(--raised) 88%, transparent) }
.hit h3 { font-size: 18px; letter-spacing: 0 } .hit h3 a { color: inherit; text-decoration: none } .hit h3 a::after { content: ''; position: absolute; inset: 0 }
.hit h3 a:focus-visible { outline: none } .hit:has(a:focus-visible) { outline: 2px solid var(--ink); outline-offset: 1px; border-radius: 6px }
.hit p { font-size: 14px; color: var(--quiet); overflow-wrap: anywhere } .hit code { font-size: 14px } .hit .of-it { text-align: right; max-width: 210px }
.hit > .glass { width: 22px; height: 22px; justify-self: center; color: var(--quiet); stroke-width: 1.4 } .hit > .mark { width: 22px; height: 22px; justify-self: center }
.hit .of-it:has(.into) { max-width: none } .into { position: relative; z-index: 1; display: inline-flex; flex-wrap: wrap; gap: 4px 20px; font-size: 16px } .into a { display: inline-flex; align-items: center; min-height: 36px; color: var(--ink); text-underline-offset: 4px }
mark { background: none; color: inherit; font-weight: 750; text-decoration: underline 2px var(--key); text-underline-offset: 3px }
.sift { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0 } .sift + .sift { margin-top: 6px }
.sift a { display: inline-flex; align-items: center; min-height: 36px; padding: 0 13px; border: 1.5px solid var(--line); border-radius: 18px; color: var(--quiet); font-size: 15px; text-decoration: none } .sift a:hover { border-color: var(--edge); color: var(--ink) } .sift [aria-current] { border-color: var(--key); color: var(--ink); font-weight: 600 }
@media (max-width: 820px) { .hit { grid-template-columns: 40px minmax(0, 1fr); gap: 0 12px } .hit .of-it { grid-column: 2; text-align: left; max-width: none } .sift a { min-height: 40px } }
`
