import { ProjectEvent } from '@reflex/counting'
import { KnownSentence } from '@reflex/problems'
import type { Message, SentEvent, TimedEvent, ToldError } from './message.ts'
import type { Vocabulary } from './vocabulary.ts'

const KINDS = ['event', 'step', 'sentence', 'page', 'platform', 'way'] as const

/** What a word is that stands on no list of its project. */
export type KindLeftOut = (typeof KINDS)[number]

/**
 * Something of a message that is not counted, for a word of it is on no list. It never holds that
 * word, for anybody can send one: docs/specs/009-sending/messages.md, "What is left out".
 */
export type LeftOut = {
  readonly kind: KindLeftOut
  /** The words before it that are on a list: the category of an event, or the step of an error. */
  readonly beside: readonly string[]
  /** Which part of the message it was, as in `events.0`. */
  readonly field: string
  readonly times: number
}

type Sorted<Of> = { readonly taken: readonly Of[]; readonly leftOut: readonly LeftOut[] }

const NEEDS: Readonly<Record<KindLeftOut, string>> = {
  event: 'an event of the vocabulary',
  step: 'a step of the vocabulary',
  sentence: 'a known sentence of the vocabulary',
  page: 'a page of the vocabulary',
  platform: 'platforms of the vocabulary',
  way: 'a way in of the vocabulary',
}

const together = <Of>(all: readonly Sorted<Of>[]): Sorted<Of> => ({
  taken: all.flatMap(({ taken }) => taken),
  leftOut: all.flatMap(({ leftOut }) => leftOut),
})

const ofEvents = ({ events }: Vocabulary) => {
  const isKnown = ProjectEvent.among(events)

  const besideOf = ([category, action]: SentEvent): readonly string[] => {
    const of = Object.entries(events).find(([one]) => one === category)
    if (of === undefined) return []

    const [known, actions] = of
    const its = Object.keys(actions).find((one) => one === action)
    return its === undefined ? [known] : [known, its]
  }

  return (
    one: SentEvent | TimedEvent<SentEvent>,
    nth: number,
  ): Sorted<ProjectEvent | TimedEvent> => {
    const [event, times] = 'times' in one ? [one.event, one.times] : [one, null]
    if (isKnown(event)) return { taken: [times === null ? event : { event, times }], leftOut: [] }
    return {
      taken: [],
      leftOut: [
        { kind: 'event', beside: besideOf(event), field: `events.${nth}`, times: times ?? 1 },
      ],
    }
  }
}

/** An error without a step would be of no problem. Without any other word it still says what it knows. */
const ofErrors = ({ steps, platforms, sentences, events }: Vocabulary) => {
  const [isStep, isPlatform, isPage] = [
    new Set(steps),
    new Set(platforms),
    new Set(events['visit']?.['page']),
  ]

  return (error: ToldError, nth: number): Sorted<ToldError> => {
    const { step, words, page, on, ...rest } = error
    const { times = 1 } = error
    if (!isStep.has(step)) {
      return {
        taken: [],
        leftOut: [{ kind: 'step', beside: [], field: `errors.${nth}.step`, times }],
      }
    }

    const without = (kind: KindLeftOut, field: string): LeftOut => ({
      kind,
      beside: [step],
      field: `errors.${nth}.${field}`,
      times,
    })
    const hasWords = words !== undefined && KnownSentence.of(words, sentences) !== null
    const hasPage = page !== undefined && isPage.has(page)
    const ranOn = Object.entries(on)
    const known = ranOn.filter(([platform]) => isPlatform.has(platform))
    return {
      taken: [
        {
          step,
          ...(hasWords && { words }),
          on: Object.fromEntries(known),
          ...(hasPage && { page }),
          ...rest,
        },
      ],
      leftOut: [
        ...(words === undefined || hasWords ? [] : [without('sentence', 'words')]),
        ...(page === undefined || hasPage ? [] : [without('page', 'page')]),
        ...(known.length === ranOn.length ? [] : [without('platform', 'on')]),
      ],
    }
  }
}

const ofWay = (message: Message<SentEvent>, { ways }: Vocabulary): readonly LeftOut[] => {
  if (message.place !== 'machine' || message.repository === undefined) return []
  return Object.hasOwn(ways, message.repository.way)
    ? []
    : [{ kind: 'way', beside: [], field: 'repository.way', times: 1 }]
}

/** What is taken of a message, and what is left out of it. */
export type Taken = { readonly read: Message; readonly leftOut: readonly LeftOut[] }

export const LeftOut = {
  kinds: KINDS,

  /** Takes what has its words on the lists of the project, and leaves out the least that has not. */
  by: (vocabulary: Vocabulary) => {
    const [eventOf, errorOf] = [ofEvents(vocabulary), ofErrors(vocabulary)]

    return (message: Message<SentEvent>): Taken => {
      const [events, errors] = [
        together(message.events.map(eventOf)),
        together(message.errors.map(errorOf)),
      ]
      const way = ofWay(message, vocabulary)
      const told = { ...message, events: events.taken, errors: errors.taken }
      const leftOut = [...events.leftOut, ...errors.leftOut, ...way]
      if (told.place !== 'machine' || way.length === 0) return { read: told, leftOut }

      const { repository: _, ...rest } = told
      return { read: rest, leftOut }
    }
  },

  /** Why it was left out, for whoever sent it: `events.0 has to be an event of the vocabulary`. */
  why: ({ kind, field }: LeftOut): string => `${field} has to be ${NEEDS[kind]}`,
} as const
