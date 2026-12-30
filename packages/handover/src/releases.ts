import { Count } from './count.ts'
import type { Stretch } from './stretch.ts'

/** The versions that came out in one hour or on one day. */
export type Release = {
  /** So many hours or days before the last one. */
  readonly ago: number
  /** The name of the version, or how many there were. */
  readonly says: string
}

const YEAR = 365

/** Where something came out in more hours or days than these, a line at each says nothing (default). */
const MOST = 8

type Version = { readonly name: string; readonly cameOut: number }

export const Releases = {
  /** In which of the last hours or days something came out, the first one first. Nothing of a year. */
  of: (versions: readonly Version[], stretch: Stretch, columns: number): readonly Release[] =>
    Array.from(
      Map.groupBy(stretch.span === YEAR ? [] : versions, ({ cameOut }) => stretch.agoOf(cameOut)),
      ([ago, out]): Release => ({
        ago,
        says: out.length === 1 ? String(out[0]?.name) : Count.of(out.length, 'version'),
      }),
    ).filter(({ ago }) => ago >= 0 && ago < (stretch.isByHour ? columns : columns - 1)),

  areMany: (releases: readonly Release[]): boolean => releases.length > MOST,

  /** As in `New versions came out in 21 of these hours.`, of too many to tell one by one. */
  inShort: (releases: readonly Release[], isByHour: boolean): string =>
    `New versions came out ${isByHour ? 'in' : 'on'} ${releases.length} of these ${isByHour ? 'hours' : 'days'}.`,
} as const
