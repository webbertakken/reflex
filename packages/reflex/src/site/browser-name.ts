/** Each names itself so, and those that are made of another one name that as well: the first that fits is it. */
const BROWSERS = [
  ['edge', /\bEdg(?:e|A|iOS)?\/(\d+)/],
  ['firefox', /\b(?:Firefox|FxiOS)\/(\d+)/],
  ['chrome', /\b(?:Chrome|HeadlessChrome|CriOS)\/(\d+)/],
  ['safari', /\bVersion\/(\d+(?:\.\d+)?).* Safari\//],
] as const

export type BrowserName = {
  readonly name: (typeof BROWSERS)[number][0]
  readonly version: string
}

export const BrowserName = {
  /** Which browser this is, or null for one that is none of the four. */
  of: (userAgent: string): BrowserName | null => {
    for (const [name, says] of BROWSERS) {
      const version = says.exec(userAgent)?.[1]
      if (version !== undefined) return { name, version }
    }
    return null
  },
} as const
