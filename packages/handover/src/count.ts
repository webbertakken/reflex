const DIGITS = new Intl.NumberFormat('en-GB')

const WORDS = [
  'no',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
] as const

const inDigits = (count: number): string => DIGITS.format(count)

const inWords = (count: number): string => WORDS[count] ?? inDigits(count)

const noun = (count: number, one: string): string => {
  if (count === 1) return one
  return one === 'person' ? 'people' : `${one.replace(/(?<=[^aeiou])y$/, 'ie')}s`
}

export const Count = {
  /** As in `four` and `13`. */
  inWords,

  /** As in `9,655`. */
  inDigits,

  /** As in `9 problems` and `1 problem`. */
  of: (count: number, one: string): string => `${inDigits(count)} ${noun(count, one)}`,

  /** As in `once`, `twice` and `71 times`. */
  times: (count: number): string => {
    if (count === 1) return 'once'
    return count === 2 ? 'twice' : `${inDigits(count)} times`
  },

  /** As in `four things` and `13 things`: only a headline has numbers in words, up to twelve. */
  ofInWords: (count: number, one: string): string => `${inWords(count)} ${noun(count, one)}`,
} as const
