/** How a state and what is told beside it look: docs/specs/004-interface-design/parts.md, "The state". */
export const PROBLEM_STYLE = `
.icon { width: 24px; height: 24px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
.face { width: 20px; height: 20px; margin-right: 12px; vertical-align: -4px; fill: currentColor }
.face .ring { fill: none; stroke: currentColor; stroke-width: 3 } .face .head { stroke: var(--page); stroke-width: 1.8 }
.share { display: flex; align-items: center; justify-content: end; gap: 14px } .told td:has(.share) { width: 1px } .share svg { flex: none; margin-right: auto } .share svg { width: 90px; height: 8px } .share rect { fill: var(--bad) } .share .all { fill: var(--raised) }

body:has(.problem) { max-width: none; padding: 0; position: relative }
body:has(.asks) { --ground: var(--you); --on: var(--on-you) }
body:has(.calm) { --ground: var(--calm); --on: var(--ink) }
body:has(.well) { --ground: var(--good); --on: var(--on-good) }
.whose { display: flex; align-items: center; gap: 10px; min-width: 0 } .whose a { color: inherit; font-weight: 700; text-decoration: none; padding: 8px 0 }
.whose a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
body:has(.problem) .top { position: absolute; z-index: 1; inset: 0 0 auto; padding: 0 24px; height: 56px; color: var(--on) }
body:has(.problem) .logo :is(.r, .g) { stroke: currentColor } body:has(.problem) .logo .y { fill: currentColor }
body:has(.problem) .top .bar { color: inherit; background: none; padding: 0 8px }
body:has(.problem) .top .bar:hover, body:has(.problem) .top .box { text-decoration: underline 1.5px; text-underline-offset: 4px }
body:has(.problem) .top kbd { display: none }
.state { position: relative; display: flex; flex-direction: column; gap: 12px; padding: 66px 24px 24px; background: var(--ground); color: var(--on); print-color-adjust: exact }
.state :focus-visible, body:has(.problem) .top :focus-visible { outline-color: var(--on) }
.state .fact { color: inherit; font-weight: 600 }
.state .faint, .state .pick, .state .bad { color: inherit }
.word { font-size: clamp(40px, calc((82vw - 62px) / 4.8), 78px); line-height: 1; font-weight: 800; letter-spacing: -.045em; white-space: nowrap }
.state h1 { font-size: 25px; line-height: 1.2; letter-spacing: -.012em; margin: 0; max-width: 18em }
.state p:not(.word) { max-width: 38em; overflow-wrap: anywhere }
.state .felt { font-size: 18px; line-height: 1.35; font-weight: 600; text-wrap: balance }
.state .choice { border-color: currentColor }
.state .choice:hover { background: none; text-decoration: underline 1.5px; text-underline-offset: 4px }
.state .choice.first { background: var(--on); border-color: var(--on); color: var(--ground) }
.emblem { position: absolute; top: 54px; right: 24px; width: clamp(56px, 18vw, 112px); fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round }
.emblem > circle { stroke-width: 9 } .emblem.dotted > circle { stroke-width: 11; stroke-dasharray: 1 17.15 }
.emblem.solid > circle { fill: currentColor } .emblem.solid g { stroke: var(--ground) }
.emblem.dotted path[d$="z"], .thirds { fill: currentColor; stroke-width: 0 }

.told { padding: 22px 24px 40px }
.how-bad .chart { position: relative }
.how-bad { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px 28px }
.many { font-size: 76px; line-height: .95; font-weight: 800; letter-spacing: -.05em; max-width: 190px }
.many.long { font-size: 42px } .over .many .fact { color: var(--ink) }
.many .fact { color: var(--bad); text-decoration: none } .many .fact:hover, .many .fact[aria-expanded] { text-decoration: underline 4px }
.many span { display: block; margin-top: 10px; font-size: 15px; line-height: 1.35; font-weight: 400; letter-spacing: 0; color: var(--quiet); overflow-wrap: anywhere }
.pace { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 28px }
.pace b { display: flex; align-items: center; gap: 8px; font-size: 20px; line-height: 1.3 } .pace span { display: block; text-wrap: balance; font-size: 15px; color: var(--quiet) } .pace p:first-child span::first-letter { text-transform: uppercase }
.one-in { display: block; max-width: 100%; margin: 5px 0 6px; fill: none; stroke: var(--edge); stroke-width: 6; stroke-linecap: round } .one-in .it { stroke: var(--bad) }
.way { margin-top: 26px } .way ol { list-style: none; margin: 14px 0 0; padding: 0 }
.way li { position: relative; display: grid; grid-template-columns: 24px minmax(0, 1fr); gap: 0 14px; padding-bottom: 14px; color: var(--quiet) }
.way li:not(:last-child)::before { content: ''; position: absolute; left: 11px; top: 26px; bottom: -1px; border-left: 2px dotted var(--edge) } .way li.is-done:not(:last-child)::before { border-left-style: solid }
.way li > svg { width: 24px; height: 24px; fill: none; stroke: var(--edge); stroke-width: 2.500; stroke-linecap: round; stroke-linejoin: round }
.way .is-done > svg circle { fill: var(--edge) } .way .is-done > svg path { stroke: var(--page) }
.way .is-done.proves > svg { stroke: var(--good) } .way .is-done.proves > svg circle { fill: var(--good) } .way .is-done.proves b { color: var(--good) }
.way .is-alive > svg { stroke: var(--key); stroke-width: 3.500 } .way .is-failed > svg { fill: var(--bad); stroke: var(--bad) } .way .is-failed > svg path + path { stroke: var(--page) } .way .is-failed b { color: var(--bad) }
.way li p:first-child { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; line-height: 24px } .way b { font-size: 16px; color: var(--ink) } .way .is-ahead b { font-weight: 500; color: inherit } .way .is-alive b { font-size: 21px } .way .when { margin-left: auto; font-size: 14px }
.way .quiet { font-size: 15px; overflow-wrap: anywhere } .way a { display: inline-block; padding: 4px 0; font-size: 15px; color: var(--key) } .way .is-alive .quiet { font-size: 16px; color: var(--ink) }
.way .proof { display: block; width: 100%; height: 8px; margin: 8px 0 4px } .way .proof path { stroke: var(--line); stroke-width: 6 } .way .proof .there { stroke: var(--key) }
@media (prefers-reduced-motion: no-preference) { .way .is-alive > svg { animation: way 3s linear infinite } } @keyframes way { to { rotate: 1turn } }
.does { list-style: none; margin: 6px 0 0; padding: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 10px 18px } .does li { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; align-items: center }
.does .choices, .does form { margin: 0; display: grid } .state .does p { font-size: 15px; line-height: 1.35 }
@media (max-width: 560px) { .does { grid-template-columns: minmax(0, 1fr); gap: 14px } .does li { gap: 6px; justify-items: start } }
.told h2 { display: flex; align-items: center; gap: 10px; margin: 28px 0 8px; font-size: 20px; color: var(--ink); scroll-margin-top: 20px } .told h2 .icon { color: var(--faint) }
.wrote-it { list-style: none } .wrote-it li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 16px; padding: 9px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere } .wrote-it li:first-child { border: 0 } .wrote-it a { color: inherit; text-underline-offset: 4px } .told .wrote-it + p { padding-top: 4px }
.told section > .words { font-family: var(--mono); color: var(--ink) }
.told .all summary { width: fit-content; min-height: 32px; font-size: 16px; line-height: 32px; color: var(--quiet); cursor: pointer; text-decoration: underline; text-decoration-color: var(--edge); text-underline-offset: 4px } .told .all summary:hover { color: var(--ink) } .told .all[open] summary { margin-bottom: 6px }
.told table { font-size: 16px } .told table ~ :is(p, h3) { margin-top: 8px } .told h3 { font-size: 18px; padding-top: 14px } .told > .rounds-of { padding-bottom: 14px } .told td { color: var(--quiet) } .told td:last-child { color: var(--ink); font-weight: 600 }

@media (max-width: 560px), (min-width: 900px) and (max-width: 1240px) {
  td:nth-child(4) .share svg { display: none } .share svg { width: 60px }
  .how-bad .chart { grid-column: 1 / -1; grid-row: 2 } .how-bad .pace { grid-column: 2; grid-row: 1; grid-template-columns: 1fr; align-content: end } .how-bad:not(:has(.chart)) .pace { align-content: start }
}
@media (max-width: 480px) { .many { font-size: 64px; max-width: 146px } .many.long { font-size: 33px } .how-bad { column-gap: 18px } .pace b { font-size: 18px } }
@media (max-width: 380px) { .told table { font-size: 14px } .told :is(td, th) + :is(td, th) { padding-left: 5px } .how-bad .pace { grid-column: 1 / -1; grid-row: 3 } }
@media (min-width: 900px) {
  .problem { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: 100vh; background: linear-gradient(90deg, var(--ground) 50%, transparent 50%) }
  body:has(.problem) .top { padding: 0 56px; height: 64px; width: 50% }
  .state { padding: 100px 56px 48px; min-height: 100vh; align-self: stretch }
  .emblem { position: static; width: min(170px, 24vh); margin: 0 0 0 -5px }
  .word { font-size: clamp(64px, calc((50vw - 112px) / 4.8), 150px); margin: 24px 0 8px }
  .state h1 { font-size: 38px; margin-bottom: 6px } .state p:not(.word) { font-size: 18px } .state .felt { font-size: 21px }
  .told { padding: 36px 56px 48px; max-width: 860px } .many { font-size: 112px; max-width: 250px } .many.long { font-size: 52px }
}
@media (min-width: 900px) and (max-width: 1240px) { .many { font-size: 84px; max-width: 160px } .many.long { font-size: 36px } }
@media (min-width: 900px) and (min-height: 760px) { .state { position: sticky; top: 0; height: 100vh; align-self: start } }
`
