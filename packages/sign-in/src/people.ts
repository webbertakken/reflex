const NUMBER = /^[1-9]\d{0,14}$/

/** Who is let in, by their number at GitHub: docs/specs/013-signing-in/signing-in.md, "Who gets in". */
export const People = {
  read: (
    told: string | undefined,
  ): { readonly numbers: ReadonlySet<number>; readonly wrong: readonly string[] } => {
    const words = (told ?? '').split(/\s+/).filter((word) => word !== '')
    return {
      numbers: new Set(words.filter((word) => NUMBER.test(word)).map(Number)),
      wrong: words.filter((word) => !NUMBER.test(word)),
    }
  },
} as const
