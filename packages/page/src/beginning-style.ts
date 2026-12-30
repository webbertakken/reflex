/** What the way to the first message looks like: docs/specs/014-accounts/accounts.md, "The first minute". */
export const BEGINNING_STYLE = `
.begins { max-width: 860px; margin: 26px 0 64px } #begun:empty { display: none } #begun { margin: 0 0 34px } main:has([data-stands=told]) h1 { font-size: 60px } #begun .choice { min-height: 52px; padding: 10px 24px; font-size: 18px }
.way > li { position: relative; display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 0 20px; align-items: start; padding-bottom: 26px }
.way > li:not(:last-child)::before { content: ''; position: absolute; left: 23px; top: 48px; bottom: 0; width: 2px; background: var(--line) } .way > li.done:not(:last-child)::before { background: var(--good) }
.disc { display: grid; place-items: center; position: relative; width: 48px; height: 48px; border-radius: 50%; border: 2px solid var(--edge); color: var(--quiet); font-size: 21px; font-weight: 600 }
.done .disc { background: var(--good); border-color: var(--good); color: var(--page) } .disc svg { width: 26px; height: 26px; stroke-width: 2.2 }
.now .disc { background: var(--you); border-color: var(--you); color: var(--on-you) }
.way h3 { font-size: 21px; line-height: 1.25; padding-top: 10px; color: var(--quiet) } .way p { color: var(--quiet); text-wrap: pretty; margin-top: 3px } .way a { color: inherit; text-underline-offset: 4px }
.way .now h3 { font-size: 26px; padding-top: 6px; color: var(--ink) } .way .now p { font-size: 17px } .way .done h3 { color: var(--ink) }
.way form, .way .copy { margin-top: 16px } .way .once { margin: 14px 0 4px } .way .another { margin-top: 12px }
.now[data-step=message] .disc::after { content: ''; position: absolute; inset: -2px; border-radius: 50%; border: 2px solid var(--you); animation: listens 2.4s ease-out infinite }
@keyframes listens { from { opacity: .9 } to { transform: scale(1.7); opacity: 0 } }
@media (prefers-reduced-motion: reduce) { .now .disc::after { animation: none !important; display: none } }
.way .there { display: none; margin-top: 18px }
@media (hover: none) and (pointer: coarse) { .way .there { display: block } .there ~ form .choice.first { background: none; border-color: var(--edge); color: var(--ink) } }
@media (max-width: 520px) { .way .once .copy { grid-template-columns: minmax(0, 1fr) } main:has([data-stands=told]) h1 { font-size: 40px } .way > li { grid-template-columns: 36px minmax(0, 1fr); gap: 0 14px } .disc { width: 36px; height: 36px; font-size: 17px } .way > li:not(:last-child)::before { left: 17px; top: 36px } .way h3 { font-size: 18px; padding-top: 6px } .way .now h3 { font-size: 21px; padding-top: 4px } }
`
