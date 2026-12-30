export const Share = {
  /**
   * As in `72 %`. A part is never told as none of it or as all, nor as more than it is: those of one
   * whole would come to more than 100.
   */
  says: (share: number): string => {
    const near = Math.round(100 * share)
    if (near === 0 && share > 0) return 'under 1 %'
    return near === 100 && share < 1 ? 'over 99 %' : `${near} %`
  },
} as const
