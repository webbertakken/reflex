import { html, type Html } from './html.ts'

/** Red and rough where an error comes in, green and smooth where it is repaired, and somebody between them. */
const SHAPES =
  '<g transform="translate(1.75 0)"><path d="M29.31 47.26L15.88 53.66L18.15 38.96L5 32L18.15 25.04L15.88 10.34L29.31 16.74" fill="none" class="r" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M40.04 9.92A23.5 23.5 0 0 1 40.04 54.08" fill="none" class="g" stroke-width="8.5" stroke-linecap="round"/><circle cx="32" cy="32" r="7.2" class="y"/></g>'

const COLOURS =
  '.r{stroke:#dc4434}.g{stroke:#178a53}.y{fill:#c96f00}@media(prefers-color-scheme:dark){.r{stroke:#ff7466}.g{stroke:#4fd08f}.y{fill:#ffb357}}'

/** `docs/assets/logo/favicon.svg`, which is the logo for under 32 px. */
export const Logo = {
  /** Beside its name on a page. The style of the page gives it its colours. */
  mark: html`<svg viewBox="0 0 64 64" aria-hidden="true">${{ html: SHAPES }}</svg>` satisfies Html,

  /** In the tab of a browser, where no style reaches it. */
  icon: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" role="img"><title>Reflex</title><style>${COLOURS}</style>${SHAPES}</svg>`)}`,
} as const
