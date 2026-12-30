/** How things look in the order of how often they came: docs/specs/004-interface-design/parts.md, "The ranking". */
export const RANKING_STYLE = `.seen { display: grid; grid-template-columns: minmax(0, 1fr) 38% 52px; gap: 14px; align-items: center; min-height: 34px }
.seen .what { overflow: hidden; text-overflow: ellipsis; white-space: nowrap } .seen a { color: inherit; text-decoration: none } .seen a:hover { text-decoration: underline; text-underline-offset: 4px } .seen small { font-size: 14px; color: var(--faint); margin-left: 8px }
.seen .broken { width: 13px; height: 13px; margin-left: 8px; fill: var(--bad) } .seen b { text-align: right } .share { width: 100%; height: 8px; border-radius: 2px } .share rect { fill: var(--ahead) }
.came-for > ul > li { padding: 9px 0; border-top: 1px solid var(--line) } .came-for > ul > li > .seen { font-size: 21px; font-weight: 600 } .came-for > ul > li > .seen .share { height: 14px } .came-for > ul > li > .seen small { font-weight: 400 }
.came-for ul ul { color: var(--quiet) } .came-for .others { font-size: 14px; color: var(--faint); padding: 4px 0 6px }
@media (max-width: 820px) { .seen { grid-template-columns: minmax(0, 1fr) 22% 40px; gap: 10px } .seen .what { white-space: normal; line-height: 1.3; padding: 5px 0 } }`
