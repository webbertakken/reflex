/** What any page looks like besides that opens with its news: docs/specs/004-interface-design/pages.md. */
export const NEWS_STYLE = `
.whose { display: flex; align-items: center; gap: 9px; min-width: 0; color: var(--quiet); white-space: nowrap }
.whose > a:not(.logo) { color: inherit; text-decoration: none; padding: 8px 0; overflow: hidden; text-overflow: ellipsis } .whose .logo, .whose span { flex: none } .whose > :last-child { flex-shrink: 99 } .whose > a:not(.logo):hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.whose b { color: var(--ink); overflow: hidden; text-overflow: ellipsis }
.icon { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
.kick { display: flex; align-items: center; font-size: 15px; font-weight: 600 } .kick.ink { color: var(--quiet) }
.lead h2 { font-size: 21px; color: var(--ink); margin: 4px 0 14px }
.tale { display: flex; gap: 6px 24px; align-items: center; margin-bottom: 20px }
.huge { font-size: 64px; line-height: 1; font-weight: 700; letter-spacing: -.045em; white-space: nowrap; margin-left: -.05em }
.was { font-size: 19px; color: var(--quiet) } .was b { color: var(--ink) } .means { color: var(--quiet); max-width: 44ch }
.also li + li { border-top: 1px solid var(--line) } .also li:first-child a { padding-top: 0 }
.also a { display: grid; grid-template-columns: minmax(0, 1fr) 190px; gap: 0 24px; padding: 14px 0 15px; color: inherit; text-decoration: none } .also a > * { grid-column: 1 }
.also .nm { font-size: 19px; line-height: 1.3; overflow-wrap: anywhere } .also .no { font-size: 17px; color: var(--quiet) } .also .no b { color: var(--ink) }
.known { display: grid; gap: 7px; margin-top: 10px; color: var(--quiet) } .known li { display: flex; gap: 11px; overflow-wrap: anywhere } .known .icon { margin-top: 2px } .known + .choices { margin-top: 12px }
.known a { color: inherit; text-underline-offset: 4px }
a:hover > .nm, a:hover > .nm > b, .rank a:hover > span:first-child { text-decoration: underline 1.5px; text-underline-offset: 4px; text-decoration-color: var(--faint) }
.rest { font-size: 15px; color: var(--quiet); padding: 9px 0; overflow-wrap: anywhere } .rest a, .fold a { color: inherit; text-underline-offset: 4px }
.fold summary { min-height: 44px; display: flex; align-items: center; gap: 8px } .fold summary::before { content: '+'; width: 1ch } .fold[open] summary::before { content: '−' } .fold summary:hover { text-decoration: underline }`

/** What the pages of what happens look like besides that. */
export const HAPPENED_STYLE = `
.head { display: grid; grid-template-columns: minmax(0, 1fr) 560px; gap: 16px 56px; margin-bottom: 26px }
.head h1 { margin-top: 6px } .below { text-wrap: balance }
.head .answer { font-weight: 400; letter-spacing: 0; line-height: 1.25; margin: 4px 0 10px; text-wrap: wrap } .answer span { display: block; font-size: 24px; font-weight: 600; letter-spacing: -.01em } .answer b { font-size: 64px; line-height: 1.05; font-weight: 700; letter-spacing: -.035em } .answer small { font-size: 18px; color: var(--quiet) } .beside { font-size: 18px; max-width: 46ch; margin-bottom: 8px }
.times { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); border-radius: 9px; overflow: hidden; background: var(--away) }
.times a { display: grid; align-content: start; padding: 11px 16px 12px; color: var(--quiet); text-decoration: none; border-top: 3px solid transparent; font-size: 15px; line-height: 1.35 }
.times b { font-size: 24px; color: var(--ink); letter-spacing: -.01em; line-height: 1.25 }
.times a:hover { background: var(--raised) } .times [aria-current] { background: var(--raised); border-color: var(--ink); color: var(--ink) }
.times a:focus-visible { outline-offset: -3px }
.until { font-size: 14px; color: var(--faint); margin-top: 9px }
.turn { color: var(--quiet); font-size: 14px; font-weight: 400; white-space: nowrap }
.turn:empty { display: none } .turn.bad { color: var(--bad); font-weight: 600 } .turn.good { color: var(--good); font-weight: 600 }
.up::before { content: '▲ ' / 'up ' } .down::before { content: '▼ ' / 'down ' }

.cols { display: block; width: 100%; height: 40px; overflow: visible }
.cols path { fill: none; stroke: var(--ahead); stroke-width: 7 } .cols .old { opacity: .6 } .cols .ink { stroke: var(--ink) } .cols .bad { stroke: var(--bad) } .cols .good { stroke: var(--good) }
.cols .before, .cols .floor { stroke-width: 1.5; vector-effect: non-scaling-stroke } .cols .before { stroke: var(--ink); opacity: .55 } .cols .floor { stroke: var(--line) }
.cols.large { height: auto } svg.cols.marks { height: 49px } .marks circle { fill: var(--ahead) } .marks circle.old { opacity: .6 } .marks circle.ink { fill: var(--ink) } .marks circle.bad { fill: var(--bad) } .marks circle.good { fill: var(--good) } .cols .marks .floor, .cols.marks .floor { stroke: var(--line); stroke-dasharray: none; stroke-width: 1.5 } .cols line { stroke: var(--key); stroke-dasharray: 2 4 }
.cols text { fill: var(--faint); font-size: 14px } .cols .v text { fill: var(--key); font-family: var(--mono) } .cols .top text { fill: var(--ink); font-weight: 650; font-size: 16px; paint-order: stroke; stroke: var(--page); stroke-width: 6px }
.was-then { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--quiet); margin-top: 4px } .lead { align-self: start } .came-out i { height: 14px; border-left: 2px dotted var(--ahead) } .was-then:not(.came-out) i { width: 22px; border-top: 2px solid var(--ink); opacity: .55 }

.line { display: block; width: 100%; height: 34px; overflow: visible; border-bottom: 1px solid var(--line) }
.line path { fill: none; stroke: var(--ink); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round }

.news, .pair, .rows.two { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: 0 64px } .rows.two { grid-template-columns: repeat(2, minmax(0, 1fr)) }
.news > :only-child { grid-column: 1 / -1 }
.news { border-top: 1px solid var(--line); padding-top: 20px }
.also .when { grid-column: 2; grid-row: 1; font-size: 14px; color: var(--quiet); overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .also .cols { grid-column: 2; grid-row: 2 / 4; height: 48px; margin-top: 4px }

.rows li { border-top: 1px solid var(--line) }
.rows li > * { display: grid; grid-template-columns: minmax(0, 1fr) 150px 76px 86px; gap: 0 18px; align-items: center; min-height: 48px; padding: 8px 0; color: inherit; text-decoration: none }
.rows li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 150px 76px } .rank li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 70px }
.rows .nm { overflow-wrap: anywhere } .rows .nm b { font-size: 17px } .rows .nm b + .shape { margin-left: 10px } .rows .nm .shape { margin-right: 6px }
.rows small { display: block; font-size: 14.5px; color: var(--quiet) } .rows .no { text-align: right; font-size: 19px } .rows .turn, .rank .turn { text-align: right }
.rank { list-style: none } .rank [aria-current] > span:first-child { font-weight: 650 } .rank [aria-current] rect { fill: var(--ink) }
.rank li > * { display: grid; grid-template-columns: minmax(0, 1fr) 70px 86px; gap: 0 10px; align-items: baseline; padding: 6px 0; color: inherit; text-decoration: none } .rank span { overflow-wrap: anywhere }
.rank small { font-size: 14px; color: var(--quiet) }
.rank b { text-align: right } .rank svg { grid-column: 1 / -1; width: 100%; height: 4px; margin-top: 3px } .rank rect { fill: var(--faint) }
.news .fold { border-top: 1px solid var(--line); color: var(--quiet) } .fold li { padding: 5px 0 } .fold li > b { color: var(--ink); margin-left: 6px }
.beside { color: var(--quiet) } .beside li { padding: 6px 0 10px } .beside b { font-size: 19px; color: var(--ink) } .beside .cols { height: 48px; margin-top: 6px }
.who-did { color: var(--quiet) } .who-did li { display: grid; grid-template-columns: 18px 90px 76px 1fr; gap: 9px; align-items: center; min-height: 34px } .who-did b { color: var(--ink); text-align: right }
.its-words { color: var(--faint); font-size: 14px; margin-top: 28px; overflow-wrap: anywhere } .its-words code + code::before { content: ' / ' }

.views { display: flex; gap: 6px; margin-top: 14px } .views a { display: flex; align-items: center; min-height: 36px; padding: 0 14px; border-radius: 9px; color: var(--quiet); font-size: 15px; text-decoration: none }
.views a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px } .views [aria-current] { background: var(--raised); color: var(--ink); font-weight: 600 }

@media (max-width: 1180px) { .head { grid-template-columns: minmax(0, 1fr) } .head > :last-child { max-width: 640px } }
@media (max-width: 1100px) {
  .news, .pair, .rows.two { grid-template-columns: minmax(0, 1fr) }
  .also { margin-top: 22px } .also li:first-child { border-top: 1px solid var(--line) } .also li:first-child a { padding-top: 14px }
}
@media (max-width: 820px) {
  .head { margin-bottom: 18px } @media (max-width: 480px) { .times { grid-auto-flow: row; grid-template-columns: repeat(2, 1fr) } } .answer b { font-size: 52px } @media (max-width: 480px) { .answer small { display: block } } .times a { padding: 9px 10px 10px } .times b { font-size: 20px }
  .huge { font-size: 76px } .tale { flex-wrap: wrap }
  .top .bar { padding: 0 9px } .top kbd { display: none }
  .also a { grid-template-columns: minmax(0, 1fr) 96px; gap: 0 14px } .also .nm { font-size: 17px } .also .when { grid-column: 1; grid-row: auto; white-space: normal; overflow-wrap: anywhere } .also .cols { grid-row: 1 / 4; align-self: center }
  .rows li > * { grid-template-columns: minmax(0, 1fr) auto 76px; gap: 4px 12px } .rows li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) auto } .rows .cols, .rows .line { grid-column: 1 / -1; grid-row: 2; height: 26px } .rows small, .rows i { display: none } .rows .turn { font-size: 13px }
  .views a { min-height: 44px }
  .rank li > * { grid-template-columns: minmax(0, 1fr) 52px 76px; gap: 0 6px } .rank .turn { font-size: 13px }
}`

/** What the field looks like besides, on which every event stands by how much it changed. */
export const FIELD_STYLE = `
.axis, .field > li { display: grid; grid-template-columns: 262px minmax(0, 1fr) 76px 86px; gap: 0 18px }
.axis { position: sticky; top: 0; z-index: 1; height: 26px; background: var(--page); color: var(--quiet); font-size: 14px } .axis > :first-child { text-align: right } .axis > :first-child::before { content: '◀ ' } .axis > :last-child { grid-column: 3 / -1; white-space: nowrap } .axis > :last-child::after { content: ' ▶' }
.axis p { position: relative } .axis i { position: absolute; font-style: normal; white-space: nowrap; transform: translateX(-50%) } .axis i:nth-child(n + 3):nth-child(-n + 5) { color: var(--ink) }
.axis i:nth-child(1) { left: 4% } .axis i:nth-child(2) { left: 19.3% } .axis i:nth-child(3) { left: 34.7% } .axis i:nth-child(4) { left: 50% } .axis i:nth-child(5) { left: 65.3% } .axis i:nth-child(6) { left: 80.7% } .axis i:nth-child(7) { left: 96% }
.field > li { border-top: 1px solid var(--line); line-height: 42px } .field .nm { color: inherit; font-size: 17px; text-decoration: none; overflow: hidden; text-overflow: ellipsis } .field .no { text-align: right; font-size: 18px } .field .turn, .field span:has(> .turn) { text-align: right } .field span:has(> .turn) { white-space: nowrap } .field .no + span > .shape { width: 11px; height: 11px; margin-right: 5px }
.places { background: linear-gradient(90deg, transparent calc(50% - .75px), var(--line) 0 calc(50% + .75px), transparent 0) } .places > svg { display: block; width: 100%; height: 42px; overflow: visible }
.places path { fill: none; vector-effect: non-scaling-stroke } .dot { stroke: var(--faint); stroke-linecap: round; opacity: .5 } .whole { stroke: var(--ink); stroke-width: 2.5 }
.out { position: relative; display: flex; align-items: center; min-height: 34px; margin-bottom: 6px; line-height: 1.25; color: inherit; font-weight: 600; text-decoration: none } .out.bad { color: var(--bad) } .out.good { color: var(--good) }
.out > svg { flex: none } .out .shape { width: 18px; height: 18px; margin: 0 -9px; z-index: 1 } .out > span { position: relative; padding: 0 4px; background: var(--page) } .out small { display: inline-block; font-size: 1em; font-weight: 400; color: var(--quiet) } .out small b { color: var(--ink) }
.more-often { justify-content: flex-end } .more-often > span { margin-right: 18px; text-align: right } .less-often > span { margin-left: 18px } .out:hover > span { text-decoration: underline; text-underline-offset: 4px }
.left { display: block; width: fit-content; margin: 0 auto 6px; padding: 0 4px; background: var(--page); color: var(--quiet); font-size: 15px; line-height: 36px; text-underline-offset: 4px }
.from-middle { position: absolute; inset: 0; width: 100%; height: 100% } .from-middle line { stroke: currentColor; stroke-width: 2; opacity: .5 }
.key { display: flex; flex-wrap: wrap; gap: 4px 22px; padding: 11px 0; border-top: 1px solid var(--line); font-size: 14px; color: var(--quiet) } .key li { display: flex; align-items: center } .key .steady { width: 11px; height: 11px; border-radius: 50%; background: var(--faint); opacity: .6; margin-right: 9px } .key .stroke { width: 2.5px; height: 16px; background: var(--ink); margin-right: 9px }

@media (max-width: 1180px) { .axis, .field > li { grid-template-columns: 180px minmax(0, 1fr) 70px 80px; gap: 0 12px } .axis i:nth-child(1), .axis i:nth-child(7) { display: none } }
@media (max-width: 820px) {
  .axis { grid-template-columns: minmax(0, 1fr) } .axis > span, .axis i:nth-child(2), .axis i:nth-child(6) { display: none } .axis i:nth-child(5) { transform: translateX(-35%) } .axis { font-size: 13px }
  .field > li { grid-template-columns: minmax(0, 1fr) auto 76px; gap: 0 12px; padding-top: 4px; line-height: 30px } .places { grid-column: 1 / -1; grid-row: 2 } .places > svg { height: 28px }
  .out { min-height: 44px; font-size: 15px } .out small { display: block; font-size: 14px }
}`

/** What a page looks like besides that tells how long something takes, or of steps. */
export const TIMED_STYLE = `
.gaps.tall { height: 128px } .gaps path { stroke-linecap: round }
.ends { display: flex; justify-content: space-between; margin-top: 6px; font-size: 13px; color: var(--faint) }
.steps, .ranges { max-width: 760px } .line .good-up-to { stroke: var(--good); stroke-dasharray: 5 5 } .good-key i { border-color: var(--good); opacity: 1 }
.how-good { margin: 0 0 26px } .how-good svg { display: block; width: 100%; height: 22px; border-radius: 4px } .how-good rect.good { fill: var(--good) } .how-good rect.fair { fill: var(--warning) } .how-good rect.bad { fill: var(--bad) }
.how-good ul { display: flex; flex-wrap: wrap; gap: 6px 34px; margin-top: 12px } .how-good li { display: flex; align-items: baseline; gap: 10px } .how-good b { font-size: 28px; letter-spacing: -.02em }
.ranges .good rect { fill: var(--good) } .ranges .fair rect { fill: var(--warning) } .ranges .bad rect { fill: var(--bad) } .steps li > *, .steps li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 70px 130px } .steps .turn:empty { display: block }
@media (max-width: 820px) {
  .steps li > *, .steps li > :has(> .turn:empty) { grid-template-columns: minmax(0, 1fr) 52px 116px }
}`
