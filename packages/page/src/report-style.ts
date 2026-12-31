/** How a report looks on a card: docs/specs/016-reports/reports.md, "Whose turn it is". */
export const REPORTED_STYLE = `
.reported { display: flex; gap: 14px; align-items: flex-start; justify-content: space-between; padding-top: 8px } .reported p { flex: 1; min-width: 0; max-width: 38em; color: var(--quiet); overflow-wrap: anywhere }
.shot { display: block; flex: none; border: 1px solid var(--line); border-radius: 9px; overflow: hidden } .shot:hover { border-color: var(--edge) } .shot img { display: block; background: var(--raised) }
.reported .shot img { width: 132px; height: 88px; object-fit: cover; object-position: top }
.said-by h3 { font-weight: 400 } .said-by .how, .said-by .said { padding-top: 6px } .said-by .who.at-home .id { margin-left: 0 } .work .id { margin-left: 6px }
@media (max-width: 480px) { .reported .shot img { width: 96px; height: 72px } }
`

/** What its own page has besides that of a problem. */
export const REPORT_STYLE = `
.state h1 { overflow-wrap: anywhere } .state .from { font-size: 15px }
.wrote { font-size: 18px; line-height: 1.45; white-space: pre-line; overflow-wrap: anywhere } .wrote summary { max-width: 38em } .wrote[open] summary > span { display: none } .wrote summary b { text-decoration: underline 1.5px; text-underline-offset: 4px } .wrote[open] summary b { display: none }
:is(.answering, .joining) summary { display: inline-flex; align-items: center } .does li:has(:is(.answering, .joining)[open]) { row-gap: 0 } .does li:has(:is(.answering, .joining)[open]) > p { display: none } :is(.answering, .joining)[open] { grid-column: 1 / -1 } :is(.answering, .joining) .choices { display: block; margin: 14px 0 6px }
:is(.answering, .joining) form { display: flex; flex-wrap: wrap; gap: 10px 12px; max-width: 38em } :is(.answering, .joining) label { display: block; font-weight: 600; margin-bottom: 4px } :is(.answering, .joining) form > label { width: 100%; margin-bottom: -6px }
:is(.answering, .joining) :is(textarea, input, select) { width: 100%; min-height: 44px; padding: 9px 12px; font: inherit; color: var(--ink); background: var(--page); border: 1.5px solid var(--on); border-radius: 9px } :is(.answering, .joining) textarea { resize: vertical; line-height: 1.45 } :is(.answering, .joining) :is(textarea, input, select):focus-visible { outline-offset: 2px }
.joining input[type=checkbox] { width: 20px; min-height: 20px; margin-right: 8px; vertical-align: -4px } .joining .when label { font-weight: 400 } .state p a { color: inherit; font-weight: 600; text-underline-offset: 4px }
.with { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; width: 100% } :is(.answering, .joining) .when { width: 100%; margin: 0 } :is(.answering, .joining) input { font-family: var(--mono) }
.told > section:first-child h2 { margin-top: 4px } .told .shot { width: fit-content; max-width: 100% } .told .shot img { max-width: 100%; max-height: 520px }
.answers, .story, .its-errors { list-style: none; margin: 0; padding: 0 } .answers li { display: grid; gap: 6px; padding: 12px 0; border-top: 1px solid var(--line) } .answers li:first-child { border: 0; padding-top: 0 } .told-them { font-size: 18px; white-space: pre-line; overflow-wrap: anywhere }
.stars svg { width: 100px; height: 20px; vertical-align: -4px; margin-right: 8px; fill: none; stroke: var(--edge); stroke-width: 1.8; stroke-linejoin: round } .stars .given { fill: var(--ink); stroke: var(--ink) } .earned { padding-top: 6px; color: var(--quiet) }
.along > div { display: grid; grid-template-columns: minmax(90px, 1fr) minmax(0, 2.4fr); gap: 16px; padding: 9px 0; border-top: 1px solid var(--line) } .along > div:first-child { border: 0 } .along dt { color: var(--quiet) } .along dd { font-weight: 600; overflow-wrap: anywhere } .its-errors li { display: grid; gap: 2px; padding: 8px 0 } .its-errors code { overflow-wrap: anywhere; white-space: pre-wrap }
@media (min-width: 900px) and (min-height: 760px) { .report .state { position: static; height: auto; min-height: 100vh } }
`

/** The list of all of them. */
export const REPORTS_STYLE = `
.whose { display: flex; align-items: center; gap: 9px; min-width: 0; color: var(--quiet); white-space: nowrap } .whose > a:not(.logo) { color: inherit; text-decoration: none; padding: 8px 0; overflow: hidden; text-overflow: ellipsis } .whose .logo, .whose span { flex: none } .whose > a:not(.logo):hover { text-decoration: underline 1.5px; text-underline-offset: 4px } .whose b { color: var(--ink) }
.seek { display: flex; gap: 10px; max-width: 620px; margin: 18px 0 22px } .seek input { flex: 1; min-width: 0; min-height: 44px; padding: 0 14px; font: inherit; color: inherit; background: var(--raised); border: 1.5px solid var(--edge); border-radius: 9px } .seek input::placeholder { color: var(--faint); opacity: 1 }
.reports { max-width: 960px } .reports h2 { margin: 0; padding: 0; font-size: 17px; font-weight: 400; line-height: 1.36; letter-spacing: 0; overflow-wrap: anywhere } .reports h2 a { display: inline-block; padding: 2px 0; color: var(--ink); text-decoration: none } .reports h2 a:hover { text-decoration: underline 1.5px; text-underline-offset: 4px }
.reports .row { grid-template-columns: 16px minmax(0, 1fr) max-content } .reports .row p { font-size: 15px } .reports .stands { text-align: right }
.older { padding: 18px 0 } .older a { display: inline-block; padding: 10px 0; color: var(--key) }
@media (max-width: 620px) { .reports .row { grid-template-columns: 16px minmax(0, 1fr) } .reports .stands { grid-column: 2; margin-top: -10px; text-align: left } }
`
