const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const VALUES = new Map(Array.from(DIGITS, (digit, value) => [digit, value]))

/** The most that a number of a source map takes: 32 bits, five to a digit. */
const MOST_DIGITS = 7

/** The last bit of a number is its sign. */
const signed = (number: number): number => (number % 2 === 1 ? -(number - 1) / 2 : number / 2)

/**
 * Reads the mappings of a source map: numbers in base 64, some to a segment. `segment` gets those of
 * each, and `line` hears that the next one is in a new line. False when it is something else.
 */
export const readBase64Numbers = (
  mappings: string,
  { segment, line }: { segment: (numbers: readonly number[]) => void; line: () => void },
): boolean => {
  let numbers: number[] = []
  let [number, digits] = [0, 0]

  const end = (): boolean => {
    if (digits > 0 || ![0, 1, 4, 5].includes(numbers.length)) return false
    if (numbers.length > 0) segment(numbers)
    numbers = []
    return true
  }

  for (const digit of mappings) {
    if (digit === ',' || digit === ';') {
      if (!end()) return false
      if (digit === ';') line()
      continue
    }
    const value = VALUES.get(digit)
    if (value === undefined || digits === MOST_DIGITS) return false

    number += (value % 32) * 32 ** digits
    digits += 1
    if (value < 32) {
      numbers.push(signed(number))
      ;[number, digits] = [0, 0]
    }
  }
  return end()
}
