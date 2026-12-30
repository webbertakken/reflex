import { RANKING_STYLE } from './ranking-style.ts'

/** How the page of a project looks: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const PROJECT_STYLE = `
.grown { display: grid; grid-template-columns: auto auto minmax(0, 1fr); gap: 14px 56px; align-items: end; padding: 14px 0 26px; border-bottom: 1px solid var(--line) }
.grown .who { display: flex; gap: 18px; align-items: center; align-self: start; padding-top: 6px }
.grown .health { font-size: 21px } .grown .health svg { width: 17px; height: 17px }
.grown .face { width: 64px; height: 64px; border-radius: 17px; font-size: 28px }
.grown h1 { font-size: 34px; margin: 0 0 4px; line-height: 1.1 }
.grown .vital { font-size: 16px } .grown .vital b { font-size: 64px; line-height: .95; letter-spacing: -.035em; margin-bottom: 6px } .grown .vital small { color: var(--quiet) } .much p { font-size: 14px; color: var(--quiet) }
.lately { display: flex; gap: 32px; align-items: end } .lately figure { flex: 1 1 0; min-width: 0 } .lately .days { flex: 0 1 240px }
.lately .beat { height: 76px } .beat .today { stroke: var(--ink) }
.lately figcaption { display: flex; justify-content: space-between; margin-top: 5px; font-size: 14px; color: var(--faint) }
.grown .legend { grid-column: -2 / -1 }
.reason { grid-column: 1 / -1; font-size: 21px; line-height: 1.35; max-width: 60ch; text-wrap: pretty }
.came-for h2 { color: var(--ink) } .of-all { margin: 8px 0 4px; font-size: 14px; color: var(--quiet) } .visited section + section, .care > * + * { margin-top: 34px } .care .row { grid-template-columns: 24px minmax(0, 1fr) } .care .row > svg:last-child:not(.mark) { display: none } .care h3, .yours .thing h3 { font-size: 16px } .yours .thing [open] h3 { font-size: 21px } .care .row p, .yours .who { font-size: 14px } .lively table { font-size: 16px }
:is(.visited, .folds) h2 { font-size: 21px } :is(.visited, .folds) h2 span { font-size: 14px; font-weight: 400; color: var(--faint); margin-left: 8px }
${RANKING_STYLE}
.folded summary { display: flex; align-items: baseline; gap: 10px } .folded summary h2 { margin: 0 } .folded summary::before { content: '+'; font-size: 21px; width: 1ch; color: var(--quiet) } .folded[open] summary::before { content: '−' } .folded summary:hover h2 { text-decoration: underline 1.5px; text-underline-offset: 5px } .folded ul { margin-top: 8px }
.doings { margin-top: 30px } .doings h2 { font-size: 21px; color: var(--ink) } .doings h2 span { font-size: 14px; font-weight: 400; color: var(--faint); margin-left: 8px }
.groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 22px 44px } .doings .seen { grid-template-columns: minmax(0, 1fr) 34% 6.4ch; min-height: 30px; gap: 12px } 
.doings .what { white-space: normal; line-height: 1.3 } .doings .seen b { font-weight: 500 }
.doing { border-top: 1px solid var(--line); padding-top: 10px } .doing h3 { display: flex; justify-content: space-between; gap: 12px; font-size: 21px } .doing h3 b { white-space: nowrap } .doing h3 small { font-size: 14px; font-weight: 400; color: var(--quiet) } .doing h3 a { color: inherit; text-decoration: none } .doing h3 a:hover { text-decoration: underline; text-underline-offset: 4px } .doing > p { font-size: 14px; color: var(--quiet); line-height: 1.35; margin-bottom: 4px } .doing .others { color: var(--faint) }
.doing ol, .doing ul { list-style: none } .doers { display: flex; gap: 18px; font-size: 14px; color: var(--quiet); margin: -2px 0 10px } .doers svg { width: 12px; height: 12px; margin-right: 7px }
.share .by-person, .doers .by-person { fill: var(--ink) } .share .by-agent, .doers .by-agent { fill: var(--ahead) } .share .by-pipeline, .doers .by-pipeline { fill: var(--calm) }
.doings .more { font-size: 14px; color: var(--quiet); margin-top: 14px } .doings .more span { margin-left: 12px } .unused summary { font-size: 14px; color: var(--quiet); padding: 10px 0; width: fit-content; text-decoration: underline; text-underline-offset: 5px } .never { margin-top: 18px; font-size: 14px; color: var(--quiet) } .never b { color: var(--ink) } .unused p { font-size: 14px; color: var(--quiet); max-width: 80ch }
.numbers { margin-top: 34px; border-top: 1px solid var(--line) } .numbers summary { padding: 14px 0; color: var(--quiet); width: fit-content } .numbers summary::before { content: '+'; display: inline-block; width: 1.4ch } .numbers[open] summary::before { content: '−' } .numbers summary:hover { text-decoration: underline }
.numbers > div { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 56px }
.foot { margin-top: 20px; font-size: 14px }
.clocked { grid-template-columns: 320px 200px minmax(0, 1fr); gap: 14px 36px; border: 0; padding-bottom: 6px } .clocked .lately figcaption { display: none } @media (min-width: 1181px) { .clocked .lately { display: contents } .clocked .lately figure:last-child { grid-column: 3; grid-row: 1 } .clocked .days { grid-column: 1; grid-row: 2 } .clocked .days .beat { height: 44px } .clocked .days figcaption { display: flex } .clocked:has(.days) .reason { grid-column: 2 / -1; align-self: start } }
.asks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 44px; align-items: start; margin: 20px 0 14px } .asks > :only-child { grid-column: 1 / -1; max-width: 860px } .asks .can-wait { padding: 18px 0 0 } .reason a { color: inherit; font-weight: 600; text-underline-offset: 5px; text-decoration-color: var(--faint) } .asks h2 { margin: 0 0 10px; font-size: 21px; color: var(--ink) }
.by-hour { display: grid; grid-template-columns: 320px 200px minmax(0, 1fr); gap: 4px 36px; align-items: end; padding: 12px 0; border-top: 1px solid var(--line) }
.by-hour h3 { font-size: 16px } .by-hour h3 a { color: inherit; text-decoration: none } .by-hour h3 a:hover { text-decoration: underline; text-underline-offset: 4px } .by-hour p, .badly > .quiet { font-size: 14px; color: var(--quiet); line-height: 1.35 }
.by-hour small { display: block; font-size: 14px; margin-top: 4px } .by-hour .often b { color: var(--ink) } .by-hour b { font-size: 34px; line-height: 1; letter-spacing: -.02em } .by-hour .beat { height: 40px } .beat .held { stroke: var(--warning) }
.out { align-items: center } .out b { font-size: 21px } .out > svg { width: 100%; overflow: visible } .out path { fill: var(--key) }
.fast { display: grid; grid-template-columns: 320px 200px minmax(0, 1fr) 190px; gap: 4px 36px; align-items: start; padding: 12px 0; border-top: 1px solid var(--line) }
.fast h3 { font-size: 16px } .fast h3 a { color: inherit; text-decoration: none } .fast h3 a:hover { text-decoration: underline; text-underline-offset: 4px } .fast div > p, .how-fast > .quiet { font-size: 14px; color: var(--quiet); line-height: 1.35 } .how-fast > .quiet { margin-top: 10px }
.fast > b { font-size: 34px; line-height: 1; letter-spacing: -.02em } .scale-of { position: relative } .scale-of svg { display: block; width: 100%; height: 20px } .scale-of .here { position: absolute; inset: 0; overflow: visible } .scale-of .here rect { fill: var(--ink); stroke: var(--page); stroke-width: 2; paint-order: stroke }
.scale-of .good { fill: var(--good) } .scale-of .between { fill: var(--warning) } .scale-of .poor { fill: var(--bad) } .scale-of rect:not(.here rect) { opacity: .6 }
.fast .scale-of p { display: grid; grid-template-columns: 1fr 1fr 1fr; color: var(--faint) } .scale-of span { transform: translateX(-50%); grid-column: 2; grid-row: 1; justify-self: start } .scale-of span + span { grid-column: 3 }
.changed { border-bottom: 1px solid var(--line); padding-bottom: 18px } .changed h2 { font-size: 21px; color: var(--ink) } .changed h2 span { font-size: 14px; font-weight: 400; color: var(--quiet); margin-left: 8px } .changed .fast svg { display: block; width: 100%; height: 24px } .was { fill: var(--calm) } .is-now { fill: var(--ahead) } .is-now.worse { fill: var(--bad) } .is-now.better { fill: var(--good) } .changed .word { color: var(--ink) }
.word { font-weight: 600 } .word small { display: block; font-weight: 400; font-size: 14px; color: var(--quiet) } .is-good { color: var(--good) } .is-could-be-better { color: var(--warning) } .is-poor { color: var(--bad) }
.how-fast { border-bottom: 1px solid var(--line); padding-bottom: 22px } .how-fast h2 { font-size: 21px; color: var(--ink) } .how-fast h2 span { font-size: 14px; font-weight: 400; color: var(--faint); margin-left: 8px }
.marks { display: grid; grid-template-columns: repeat(4, 1fr) 0; margin-left: 592px; font-size: 14px; color: var(--faint) } .marks span:last-child { justify-self: end }
.badly { border-bottom: 1px solid var(--line); padding-bottom: 22px }
.badly h2 { font-size: 21px; color: var(--ink) } .badly h2 span { font-size: 14px; font-weight: 400; color: var(--faint); margin-left: 8px }
.visited { display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 0 56px; align-items: start; margin-top: 22px } .visited > :only-child { grid-column: 1 / -1 }
.visited { grid-template-rows: auto auto 1fr } .visited > * { grid-column: 2 } .visited > .what-for { grid-area: 1 / 1 / 4 / 2 } .visited > .badly { margin-bottom: 30px } .visited > .care { margin-top: 34px } .care .folded summary { flex-wrap: wrap } .visited .by-hour { grid-template-columns: minmax(0, 1fr) fit-content(152px) } .visited .by-hour > svg { grid-column: 1 / -1 } .visited .marks { margin: 0 }
.visited .doings { margin: 0 } .visited .groups { grid-template-columns: minmax(0, 1fr) }
.held-up { grid-column: 1 / -1; display: flex; align-items: center; gap: 28px; margin-top: 6px } .longest { font-size: 21px; white-space: nowrap } .longest b { font-size: 44px; line-height: 1; letter-spacing: -.03em } .for { font-size: 16px; line-height: 1.4; color: var(--quiet); max-width: 64ch; text-wrap: balance } .for b { color: var(--ink) }
.autofix { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 4px 20px; align-items: center; margin-top: 20px; padding: 12px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line) } .grown:not(.clocked) + .autofix { margin-top: 0; border-top: 0 } .autofix h2 { margin: 0; font-size: 21px; color: var(--ink) } .autofix p { font-size: 16px; line-height: 1.4; color: var(--quiet); max-width: 76ch; text-wrap: pretty } .autofix .choices { margin: 0; padding: 0 }
.switch { display: inline-flex; align-items: center; gap: 10px; min-width: 104px } .track { position: relative; width: 40px; height: 22px; border-radius: 11px; border: 2px solid currentColor } .track::after { content: ''; position: absolute; top: 3px; left: 3px; width: 12px; height: 12px; border-radius: 6px; background: currentColor } [aria-checked="true"] .track { background: var(--good); border-color: var(--good) } [aria-checked="true"] .track::after { left: 21px; background: var(--page) }
.folds:empty { display: none } .folds { margin-top: 8px } .folds > section, .folds > div { border-bottom: 1px solid var(--line); padding: 12px 0; margin: 0 } .folds .folded summary { flex-wrap: wrap } .folds .folded summary p { font-size: 14px; color: var(--quiet) } .folds .folded[open] { padding-bottom: 14px } .folds .doings h2 { font-size: 21px }
@media (max-width: 1180px) { .fast { grid-template-columns: minmax(0, 1fr) auto } .by-hour { grid-template-columns: minmax(0, 1fr) fit-content(132px); column-gap: 20px } .fast .scale-of { grid-column: 1 / -1 } .fast .word { grid-column: 1 / -1; display: flex; gap: 10px; align-items: baseline } .by-hour > svg { grid-column: 1 / -1 } .marks { margin: 0 } }
@media (max-width: 1180px) { .groups { grid-template-columns: repeat(2, minmax(0, 1fr)) }  .grown { grid-template-columns: auto minmax(0, 1fr); gap: 14px 32px } .lately { grid-column: 1 / -1 } .much { justify-self: end } }
@media (max-width: 1000px) { .asks { grid-template-columns: minmax(0, 1fr) } }
@media (max-width: 1180px) { .visited { grid-template-columns: minmax(0, 1fr); row-gap: 28px } .visited > :is(*, .what-for) { grid-area: auto; margin: 0 } }
@media (max-width: 820px) {
  .lately .days figcaption:has(:nth-child(3)) { justify-content: center } .lately .days figcaption:has(:nth-child(3)) :nth-child(odd) { display: none } .grown .legend { grid-column: 1 / -1 }
  .held-up { display: block } .held-up span { display: block } .longest b { display: block; margin: 2px 0 8px }
  .grown { gap: 14px 12px; padding-top: 6px } .grown .face { width: 48px; height: 48px; font-size: 21px } .grown .who { gap: 12px; padding: 0 } .grown h1 { font-size: 21px } .grown .vital b { font-size: 44px }
  .grown .vital { text-align: right } .much p { text-align: right } .lately .beat { height: 48px } .lately { gap: 16px } .lately .days { flex: 0 1 34% } .reason { font-size: 17px }
  .autofix { grid-template-columns: minmax(0, 1fr) auto } .autofix p { grid-row: 2; grid-column: 1 / -1; font-size: 14px }
  .groups { grid-template-columns: minmax(0, 1fr) } .doings .seen { grid-template-columns: minmax(0, 1fr) 30% 6.4ch }
  :is(.visited, .folds) h2 span { display: block; margin: 2px 0 0 } .seen small { display: none } .numbers > div { grid-template-columns: minmax(0, 1fr) }
}`
