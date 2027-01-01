/**
 * Works something out once for each thing that it is asked of, and lets go of it with that thing. The
 * thing has to stay as it is, as all that is read from a ledger does.
 */
export const onceFor = <Of extends object, Made>(make: (one: Of) => Made): ((one: Of) => Made) => {
  const known = new WeakMap<Of, { readonly made: Made }>()
  return (one) => {
    const there = known.get(one)
    if (there !== undefined) return there.made

    const made = make(one)
    known.set(one, { made })
    return made
  }
}
