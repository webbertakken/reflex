/** What is left of a name once nobody minds how it is written. */
const bare = (name: string): string => name.toLowerCase().replaceAll(/[^\p{L}\d]+/gu, '')

/** From so many letters on, a piece of a name says which one is meant. */
const TELLING = 3

/** How many letters have to be put in, taken out or changed until one is the other. */
const stepsBetween = (one: string, other: string): number => {
  const letters = Array.from(other)
  return Number(
    Array.from(one)
      .reduce(
        (above, letter, row) =>
          letters.reduce<readonly number[]>(
            (here, its, at) => [
              ...here,
              Math.min(
                Number(here[at]) + 1,
                Number(above[at + 1]) + 1,
                Number(above[at]) + Number(letter !== its),
              ),
            ],
            [row + 1],
          ),
        [0, ...letters.map((_, at) => at + 1)] as readonly number[],
      )
      .at(-1),
  )
}

/** At most two letters of five may be wrong. */
const WRONG_AT_MOST = 2 / 5

/** How far a name is from what was written, or null when nobody would take one for the other. */
const distance = (written: string, name: string): number | null => {
  const [one, other] = [bare(written), bare(name)]
  const [short, long] = one.length < other.length ? [one, other] : [other, one]
  if (short === '') return null
  if (short.length >= TELLING && long.includes(short)) return Number(short !== long)
  const steps = stepsBetween(one, other)
  return steps <= long.length * WRONG_AT_MOST ? steps : null
}

export const Alike = {
  /** Those of which one name comes near to what was written, the nearest first. */
  to: <One>(
    written: string,
    all: readonly One[],
    namesOf: (one: One) => readonly string[],
  ): readonly One[] =>
    all
      .flatMap((one) => {
        const near = namesOf(one).flatMap((name) => distance(written, name) ?? [])
        return near.length === 0 ? [] : { one, far: Math.min(...near) }
      })
      .toSorted((one, other) => one.far - other.far)
      .map(({ one }) => one),
} as const
