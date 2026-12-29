/** What the pages of what happens look like besides: docs/specs/004-interface-design/pages.md. */
export const HAPPENED_STYLE = `
.whose { display: flex; align-items: center; gap: 9px; min-width: 0; color: var(--quiet); white-space: nowrap }
.whose > a:not(.logo) { color: inherit; text-decoration: none; padding: 8px 0; overflow: hidden; text-overflow: ellipsis } .whose .logo, .whose span { flex: none } .whose > :last-child { flex-shrink: 99 } .whose > a:not(.logo):hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.whose b { color: var(--ink); overflow: hidden; text-overflow: ellipsis }
.icon { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
.shape { display: inline-block; flex: none; width: 13px; height: 13px; border: 2px solid var(--quiet); border-radius: 50%; margin-right: 9px; vertical-align: -1px; forced-color-adjust: none }
.shape.better { background: var(--good); border-color: var(--good) } .shape.worse { background: var(--bad); border: 0; border-radius: 0; clip-path: polygon(50% 4%, 100% 94%, 0 94%) }

.head { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 16px 56px; margin-bottom: 26px }
.head h1 { margin-top: 6px } .below { text-wrap: balance }
.times { display: grid; grid-template-columns: repeat(3, 1fr); border-radius: 9px; overflow: hidden; background: var(--away) }
.times a { display: grid; align-content: start; padding: 11px 16px 12px; color: var(--quiet); text-decoration: none; border-top: 3px solid transparent; font-size: 15px; line-height: 1.35 }
.times b { font-size: 24px; color: var(--ink); letter-spacing: -.01em; line-height: 1.25 }
.times a:hover { background: var(--raised) } .times [aria-current] { background: var(--raised); border-color: var(--ink); color: var(--ink) }
.times a:focus-visible { outline-offset: -3px }
.until { font-size: 14px; color: var(--faint); margin-top: 9px }
.turn { color: var(--quiet); font-size: 14px; font-weight: 400; white-space: nowrap }
.turn:empty { display: none } .turn.bad { color: var(--bad); font-weight: 600 } .turn.good { color: var(--good); font-weight: 600 }
.up::before { content: '▲ ' / 'up ' } .down::before { content: '▼ ' / 'down ' }

.line { display: block; width: 100%; height: 34px; overflow: visible; border-bottom: 1px solid var(--line) } .line.large { height: auto; border: 0 } .line svg { overflow: visible }
.line path { fill: none; stroke: var(--ink); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round }
.line .old { stroke: var(--faint); stroke-width: 1.5 } .line .span { fill: var(--away); stroke: none } .line .run { stroke-dasharray: 3 4 }
.line .rel { stroke: var(--key); stroke-width: 1.2; opacity: .75 }
.line .bad { stroke: var(--bad); stroke-width: 2.6 } .line .good { stroke: var(--good); stroke-width: 2.6 }
.line circle { fill: var(--page); stroke: var(--ink); stroke-width: 2 } .line text { fill: var(--faint); font-size: 13px } .line .v text { fill: var(--key); font-family: var(--mono) }

.news, .pair, .rows.two { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: 0 64px } .rows.two { grid-template-columns: repeat(2, minmax(0, 1fr)) }
.news > :only-child { grid-column: 1 / -1 }
.news { border-top: 1px solid var(--line); padding-top: 20px }
.kick { display: flex; align-items: center; font-size: 15px; font-weight: 600 } .kick.ink { color: var(--quiet) }
.lead h2 { font-size: 32px; line-height: 1.14; letter-spacing: -.02em; color: var(--ink); margin: 4px 0 12px; text-wrap: balance; overflow-wrap: anywhere }
.tale { display: flex; gap: 6px 24px; align-items: center; margin-bottom: 20px }
.huge { font-size: 104px; line-height: .95; font-weight: 700; letter-spacing: -.045em; white-space: nowrap; margin-left: -.05em }
.was { font-size: 19px; color: var(--quiet) } .was b { color: var(--ink) } .means { color: var(--quiet); max-width: 44ch }
.known { display: grid; gap: 7px; margin-top: 10px; color: var(--quiet) } .known li { display: flex; gap: 11px; overflow-wrap: anywhere } .known .icon { margin-top: 2px } .known + .choices { margin-top: 12px }
.also li + li { border-top: 1px solid var(--line) } .also li:first-child a { padding-top: 0 }
.also a { display: grid; grid-template-columns: minmax(0, 1fr) 190px; gap: 0 24px; padding: 14px 0 15px; color: inherit; text-decoration: none } .also a > * { grid-column: 1 }
.also .nm { font-size: 19px; line-height: 1.3; overflow-wrap: anywhere } .also .no { font-size: 17px; color: var(--quiet) } .also .no b { color: var(--ink) }
.also .when { grid-column: 2; grid-row: 1; font-size: 14px; color: var(--quiet); overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .also .line { grid-column: 2; grid-row: 2 / 4; height: 48px; margin-top: 4px }
a:hover > .nm, a:hover > .nm > b, .rank a:hover > span:first-child { text-decoration: underline 1.5px; text-underline-offset: 4px; text-decoration-color: var(--faint) }

.rows li { border-top: 1px solid var(--line) }
.rows li > * { display: grid; grid-template-columns: minmax(0, 1fr) 150px 76px 86px; gap: 0 18px; align-items: center; min-height: 48px; padding: 8px 0; color: inherit; text-decoration: none }
.rows li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 150px 76px } .rank li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 70px }
.rows .nm { overflow-wrap: anywhere } .rows .nm b { font-size: 17px } .rows .nm b + .shape { margin-left: 10px } .rows .nm .shape { margin-right: 6px }
.rows small { display: block; font-size: 14.5px; color: var(--quiet) } .rows .no { text-align: right; font-size: 19px } .rows .turn, .rank .turn { text-align: right }
.rank { list-style: none }
.rank li > * { display: grid; grid-template-columns: minmax(0, 1fr) 70px 86px; gap: 0 10px; align-items: baseline; padding: 6px 0; color: inherit; text-decoration: none } .rank span { overflow-wrap: anywhere }
.rank b { text-align: right } .rank svg { grid-column: 1 / -1; width: 100%; height: 4px; margin-top: 3px } .rank rect { fill: var(--faint) }
.rest { font-size: 15px; color: var(--quiet); padding: 9px 0; overflow-wrap: anywhere } .rest a, .fold a { color: inherit; text-underline-offset: 4px }
.fold summary { min-height: 44px; display: flex; align-items: center; gap: 8px } .fold summary::before { content: '+'; width: 1ch } .fold[open] summary::before { content: '−' } .fold summary:hover { text-decoration: underline }
.news .fold { border-top: 1px solid var(--line); color: var(--quiet) } .fold li { padding: 5px 0 } .fold li > b { color: var(--ink); margin-left: 6px }
.who-did { color: var(--quiet) } .who-did li { display: grid; grid-template-columns: 18px 90px 76px 1fr; gap: 9px; align-items: center; min-height: 34px } .who-did b { color: var(--ink); text-align: right }
.its-words { color: var(--faint); font-size: 15px; margin-top: 8px; overflow-wrap: anywhere } .its-words code + code::before { content: ' / ' }

@media (max-width: 1180px) { .head { grid-template-columns: minmax(0, 1fr) } .head > :last-child { max-width: 640px } }
@media (max-width: 1100px) {
  .news, .pair, .rows.two { grid-template-columns: minmax(0, 1fr) }
  .also { margin-top: 22px } .also li:first-child { border-top: 1px solid var(--line) } .also li:first-child a { padding-top: 14px }
}
@media (max-width: 820px) {
  .head { margin-bottom: 18px } .times a { padding: 9px 10px 10px } .times b { font-size: 20px }
  .lead h2 { font-size: 26px } .huge { font-size: 76px } .tale { flex-wrap: wrap }
  .also a { grid-template-columns: minmax(0, 1fr) 96px; gap: 0 14px } .also .nm { font-size: 17px } .also .when { grid-column: 1; grid-row: auto; white-space: normal; overflow-wrap: anywhere } .also .line { grid-row: 1 / 4; align-self: center }
  .rows li > * { grid-template-columns: minmax(0, 1fr) auto 76px; gap: 4px 12px } .rows li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) auto } .rows .line { grid-column: 1 / -1; grid-row: 2; height: 26px } .rows small, .rows i { display: none } .rows .turn { font-size: 13px }
  .top .bar { padding: 0 9px } .top kbd { display: none }
  .rank li > * { grid-template-columns: minmax(0, 1fr) 52px 76px; gap: 0 6px } .rank .turn { font-size: 13px }
}`
