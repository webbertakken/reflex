/** The colours of the page: docs/specs/004-interface-design/parts.md, "Colour". */
export const Palette = {
  dark: {
    page: '#0f1a1f',
    raised: '#17262c',
    away: '#14232a',
    line: '#2b3f47',
    ink: '#eef4f3',
    quiet: '#b9c7ca',
    faint: '#93a7ad',
    good: '#4fd08f',
    bad: '#ff7466',
    warning: '#e2c65f',
    key: '#62b6ff',
    you: '#ffb357',
    'on-you': '#1f1404',
    'on-good': '#04160c',
    calm: '#22363e',
    missed: '#c9d6d8',
    ahead: '#6d868f',
    edge: '#63808b',
  },
  light: {
    page: '#f6f9f9',
    raised: '#e9efef',
    away: '#e6eded',
    line: '#cbd7d9',
    ink: '#10201f',
    quiet: '#3c5054',
    faint: '#51666b',
    good: '#0d6e42',
    bad: '#bd2b1f',
    warning: '#705a00',
    key: '#0b62ab',
    you: '#955000',
    'on-you': '#ffffff',
    'on-good': '#ffffff',
    calm: '#d3dfe1',
    missed: '#3c5054',
    ahead: '#728a92',
    edge: '#6b838b',
  },
} as const satisfies Record<string, Record<string, `#${string}`>>

/** The colours of what code is made of, which only the pages of lines have. */
export const CodePalette = {
  dark: { word: '#c9b0ff', literal: '#86dccb' },
  light: { word: '#5f35a8', literal: '#0a5c57' },
} as const
