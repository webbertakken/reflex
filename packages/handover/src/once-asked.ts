/** Works something out when it is asked for, and not a second time. What no page shows is never worked out. */
export const onceAsked = <Said>(work: () => Said): (() => Said) => {
  let known: { readonly said: Said } | null = null
  return () => {
    known ??= { said: work() }
    return known.said
  }
}
