import { tellReflex, type SiteVocabulary } from '@webbertakken/reflex/page'
import { breakOnTheMap } from './tram-map.ts'

/** What the site of the tram company may tell. */
export const vocabulary = {
  users: 'visitors',
  events: { page: { open: ['timetable'] }, ticket: { buy: [] } },
  steps: ['/', '/timetable'],
  platforms: ['chrome'],
  sentences: [{ words: "can't load [file]", owner: 'project' }],
} as const satisfies SiteVocabulary

declare global {
  interface Window {
    readonly tram: ReturnType<typeof tellReflex<typeof vocabulary>>
    readonly breakWith: (words: string) => void
    readonly breakOnTheMap: (words: string) => void
  }
}

/** Raises an error that nothing catches. */
const breakWith = (words: string): void => {
  queueMicrotask(() => {
    throw new Error(words)
  })
}

/** What each page of it runs. */
export const start = (users: SiteVocabulary['users']): void => {
  const scripts = new URL('.', import.meta.url).href
  const tram = tellReflex({ vocabulary: { ...vocabulary, users }, version: '4.8.1', scripts })
  Object.assign(window, { tram, breakWith, breakOnTheMap })
}
