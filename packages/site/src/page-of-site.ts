const BLANK = /^\[[^\]]+\]$/

const wordsOf = (path: string): readonly string[] => path.split('/').filter((word) => word !== '')

const isWithin = (path: string, step: string): boolean =>
  path === step || path.startsWith(step.endsWith('/') ? step : `${step}/`)

/** Which page of a site a path leads to, in the words of its vocabulary and never in its own. */
export const PageOfSite = {
  /** The longest step with which it begins. Every path begins with `/`, which is always one. */
  part: (path: string, steps: readonly string[]): string =>
    steps
      .filter((step) => isWithin(path, step))
      .reduce((longest, step) => (step.length > longest.length ? step : longest), '/'),

  /** The page as it is listed, or null when it is not. One that fits word for word goes first. */
  page: (path: string, pages: readonly string[]): string | null => {
    const words = wordsOf(path)
    const isLike = (page: string, isSame: (word: string, own?: string) => boolean): boolean => {
      const its = wordsOf(page)
      return its.length === words.length && its.every((word, nth) => isSame(word, words[nth]))
    }

    return (
      pages.find((page) => isLike(page, (word, own) => word === own)) ??
      pages.find((page) => isLike(page, (word, own) => word === own || BLANK.test(word))) ??
      null
    )
  },
} as const
