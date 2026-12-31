import { html, type Html } from './html.ts'

/** Each has one meaning, wherever it stands, and words beside it: agent-native.md, "A state is recognised". */
const PATHS = {
  machine: 'M5 5h14v10H5zM2 19h20',
  browser: 'M3 5h18v14H3zM3 9.5h18M6 7.2v.01M8.6 7.2v.01',
  measured: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
  server: 'M4 4h16v7H4zM4 13h16v7H4zM7.5 7.5v.01M7.5 16.5v.01',
  versions: 'M3 4v7l10 10 8-8L11 3H4a1 1 0 0 0-1 1zM7.5 7.5v.01',
  problem: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.01',
  words: 'M4 4h16v12h-9l-5 4v-4H4zM8 8.5h8M8 12h5',
  code: 'M8 6l-6 6 6 6M16 6l6 6-6 6',
  pages: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  lines: 'M4 6h16M4 12h16M4 18h10',
  question: 'M8.6 9a3.5 3.5 0 1 1 5 3.1c-1.1.6-1.6 1.2-1.6 2.4M12 18v.01',
  done: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  worse: 'M3 17l6-6 4 4 8-9M15 6h6v6',
  better: 'M3 7l6 6 4-4 8 9M15 18h6v-6',
  same: 'M4 9h16M4 15h16',
  few: 'M6 12h12',
  began: 'M3 17h8V8h10',
  returns: 'M2 16h4V8h4v8h5V8h4v8h3',
  tick: 'M5 12.5l5 5L19.5 7',
  go: 'M9 6.5l8.5 5.5L9 17.5z',
  back: 'M10 6l-4.5 4.5L10 15M5.5 10.5h9a4 4 0 0 1 0 8H11',
  hourglass: 'M7.5 4.5h9M7.5 19.5h9M8.5 4.5v3l7 9v3M15.5 4.5v3l-7 9v3',
  spanner: 'M7 10h3V7L6.5 3.5a6 6 0 0 1 8 8l6 6a2.1 2.1 0 0 1-3 3l-6-6a6 6 0 0 1-8-8z',
  tally: 'M7 6v12M10.3 6v12M13.7 6v12M17 6v12M4.5 15.5l15-7',
  join: 'M6 4v5a5 5 0 0 0 5 5h8M15 10l4 4-4 4M6 14v6',
  person: 'M12 4.5a3.5 3.5 0 1 0 .01 0M5.5 19.5a6.5 6.5 0 0 1 13 0',
} as const

export type Icon = keyof typeof PATHS

/** The lines of an icon, for whatever draws it within a picture of its own. */
export const linesOfIcon = (icon: Icon): Html => html`<path d="${PATHS[icon]}" />`

/** An icon beside its word, which is what is read aloud. */
export const iconOf = (icon: Icon): Html =>
  html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${linesOfIcon(icon)}</svg>`
