/** How many letters stand together in the index of words. SQLite counts a letter of two halves as one. */
const TOGETHER = 3

/** Texts of which a line has to hold one, each long enough for the index. */
type OneOf = readonly string[]

const isLong = (text: string): boolean => Array.from(text).length >= TOGETHER

const lettersOf = (text: string): string => {
  const letters = Array.from(text)
  return letters
    .slice(0, 1 - TOGETHER)
    .map(
      (_, at) =>
        `"${letters
          .slice(at, at + TOGETHER)
          .join('')
          .replaceAll('"', '""')}"`,
    )
    .join(' AND ')
}

const matchOf = (all: readonly OneOf[]): string =>
  all.map((some) => `(${some.map((text) => `(${lettersOf(text)})`).join(' OR ')})`).join(' AND ')

/** A letter as JSON writes it by its number, which some programs do with every letter that is not plain. */
const byNumber = (letter: string): string =>
  `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`

/** The ways in which programs write this value within JSON. */
const written = (value: string): readonly string[] => {
  const usual = JSON.stringify(value).slice(1, -1)
  const inAscii = usual.replaceAll(/[^ -~]/g, byNumber)
  return [
    ...new Set([
      value,
      ...[usual, inAscii].flatMap((one) => [one, one.replaceAll('/', String.raw`\/`)]),
    ]),
  ]
}

/** The part of a line stands in brackets, each of its words after a bracket or a space. */
const ofPart = (value: string): readonly OneOf[] => {
  const [first = '', ...others] = value.split(' ')
  return [`[${first}`, ...others].filter(isLong).map((word) => [word])
}

const ofField = (name: string, value: string): readonly OneOf[] => {
  const key = `${JSON.stringify(name)}:`
  const values = written(value)
  return values.every(isLong)
    ? [values, [JSON.stringify(name)]]
    : [values.flatMap((one) => ['', ' ', '"', ' "'].map((before) => `${key}${before}${one}`))]
}

/**
 * What leads to lines by the index of their words, which knows only which three letters stand in one.
 * It finds a few too many, and never one too few, so each line it finds is looked at once more.
 */
export const WordsIndex = { matchOf, ofPart, ofField } as const
