import type { KnownSentence } from './known-sentence.ts'

const BLANK = /\[[a-z]+(?: [a-z]+)*\]/

/** What stands around the blanks of a sentence, letter for letter. */
export const partsOf = ({ words }: KnownSentence): string[] => words.split(BLANK)

/** The part that is the least likely to be found by chance; empty when a sentence is all blanks. */
export const longestPart = (sentence: KnownSentence): string =>
  partsOf(sentence).reduce((longest, part) => (part.length > longest.length ? part : longest), '')

export const literally = (text: string): string =>
  text.replaceAll(/[$()*+./?[\\\]^{|}-]/g, String.raw`\$&`)
