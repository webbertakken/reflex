import { Vocabulary } from '@reflex/messages'
import { RecognisedSentence } from '@reflex/problems'
import { describe, expect, it } from 'vitest'
import { SiteVocabulary } from './site-vocabulary.ts'

const ferry = SiteVocabulary.of({
  pages: ['/', '/crossings', '/crossings/night', '/news/2026/storm', '/orders/[order]'],
})

/** The words of the known sentence in an error of a site that named none of its own. */
const knownIn = (error: string) => RecognisedSentence.in(error, ferry.sentences)?.words

// docs/specs/009-sending/site.md, "What needs no words"
describe('the vocabulary of a site', () => {
  it('is whole with its pages alone', () => {
    const { sentences, ...words } = ferry

    expect(words).toEqual({
      users: 'visitors',
      events: {
        visit: {
          part: ['/', '/crossings', '/news', '/orders'],
          page: ['/', '/crossings', '/crossings/night', '/news/2026/storm', '/orders/[order]'],
        },
      },
      steps: ['/', '/crossings', '/news', '/orders'],
      platforms: ['chrome', 'edge', 'firefox', 'safari'],
    })
    expect(sentences.length).toBeGreaterThan(0)
  })

  it('is one that Reflex takes', () => {
    expect(Vocabulary.read(JSON.stringify(ferry))).toEqual({ read: { ...ferry, ways: {} } })
  })

  it('counts no page and no part where none is named', () => {
    const { events, steps } = SiteVocabulary.of({ users: 'visits' })

    expect([events, steps]).toEqual([{}, ['/']])
  })

  it('has what the makers choose instead, and what they add', () => {
    const own = { words: 'the ferry is full', owner: 'user' } as const
    const { users, events, steps, platforms, sentences } = SiteVocabulary.of({
      users: 'visits',
      pages: ['/crossings/night'],
      steps: ['/', '/crossings/night'],
      events: { ticket: { buy: [] } },
      platforms: [],
      sentences: [own],
    })

    expect([users, steps, platforms]).toEqual(['visits', ['/', '/crossings/night'], []])
    expect(events).toEqual({
      visit: { part: ['/', '/crossings'], page: ['/crossings/night'] },
      ticket: { buy: [] },
    })
    // The first one that an error holds is told, so their own go before all others.
    expect(sentences[0]).toEqual(own)
    expect(sentences.length).toBe(ferry.sentences.length + 1)
  })

  it.each([
    ['Error: Minified React error #418; visit https://react.dev', 'Minified React error #418'],
    ['ChunkLoadError: Loading chunk 12 failed.', 'Loading chunk [number] failed'],
    [
      'TypeError: Failed to fetch dynamically imported module: https://ferry.example/a.js',
      'Failed to fetch dynamically imported module',
    ],
    ['TypeError: Failed to fetch', 'Failed to fetch'],
    [
      "TypeError: Cannot read properties of undefined (reading 'secret')",
      "Cannot read properties of undefined (reading '[name]')",
    ],
    ["ReferenceError: Can't find variable: secret", "Can't find variable: [name]"],
    ['something of its own', undefined],
  ])('knows what browsers and packers say: %s', (error, words) => {
    expect(knownIn(error)).toBe(words)
  })
})
