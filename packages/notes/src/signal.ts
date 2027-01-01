import { Version } from '@reflex/problems'

/** What a note is about, by its address behind the project: docs/specs/017-daybook/daybook.md, "What it is about". */
export type Signal =
  | { readonly is: 'problem'; readonly number: number }
  | { readonly is: 'report'; readonly number: number }
  | { readonly is: 'event'; readonly words: readonly string[] }
  | { readonly is: 'measurement'; readonly path: string }
  | { readonly is: 'version'; readonly name: string }

const NUMBERED = /^(?<report>reports\/)?(?<number>[1-9]\d{0,14})$/

const decoded = (words: string): readonly string[] => {
  try {
    return words.split('/').map(decodeURIComponent)
  } catch {
    return []
  }
}

const eventIn = (behind: string): Signal | null => {
  const words = decoded(behind)
  const isEvent = (words.length === 2 || words.length === 3) && !words.includes('')
  return isEvent ? { is: 'event', words } : null
}

const measurementIn = (behind: string): Signal | null => {
  const [path = '', ...others] = decoded(behind)
  return path !== '' && others.length === 0 ? { is: 'measurement', path } : null
}

export const Signal = {
  /** Null for what is the address of nothing that a note can be about. */
  read: (address: string): Signal | null => {
    const numbered = NUMBERED.exec(address)?.groups
    if (numbered !== undefined) {
      const number = Number(numbered['number'])
      return numbered['report'] === undefined ? { is: 'problem', number } : { is: 'report', number }
    }
    if (address.startsWith('happened/')) return eventIn(address.slice('happened/'.length))
    if (address.startsWith('measured/')) return measurementIn(address.slice('measured/'.length))
    return Version.isName(address) ? { is: 'version', name: address } : null
  },

  /** The one way in which it is written down. */
  address: (signal: Signal): string => {
    if (signal.is === 'problem') return String(signal.number)
    if (signal.is === 'report') return `reports/${signal.number}`
    if (signal.is === 'version') return signal.name
    if (signal.is === 'measurement') return `measured/${encodeURIComponent(signal.path)}`
    return `happened/${signal.words.map(encodeURIComponent).join('/')}`
  },
} as const
