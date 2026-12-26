/** How many numbers there are. Fixed for good: another size makes every project look new. */
const LAST = 16_384

/**
 * The number from 1 to 16,384 by which a project is counted. It never changes, and thousands of
 * repositories have the same one, so it names nobody.
 */
export type SharedNumber = number

export const SharedNumber = {
  last: LAST,

  /**
   * Works out a project's number on the project's own machine, so that its address never has to
   * leave it. The product is part of it: one repository has unrelated numbers in two products.
   */
  of: async (product: string, address: string): Promise<SharedNumber> => {
    const hash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${product}\n${address}`),
    )

    return (new DataView(hash).getUint16(0) % LAST) + 1
  },

  /** Puts a number on one of fewer places, a power of two, because a small crowd hides nobody. */
  fold: (number: SharedNumber, places: number): number => ((number - 1) % places) + 1,
} as const
