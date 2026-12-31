import type { TooMany } from '@reflex/ledger'
import { Version } from '@reflex/problems'
import { PackedSpot, SourceMap } from '@reflex/spots'
import type { Noted } from '@reflex/strangers'
import { reachedBy, type Asked, type SentBy } from './asked.ts'
import { digestOf } from './digest-of.ts'
import { readMapList } from './map-list.ts'
import type { ProjectInside } from './project-inside.ts'
import { GUARDS, noProject, nothingChanged, say, tooLong } from './say.ts'

const KILOBYTE = 1024

/** The names of some 10,000 packed files, each with its digest. */
const MOST_OF_A_LIST = 1024 * KILOBYTE
const MOST_OF_A_MAP = 8 * 1024 * KILOBYTE

/** What lies behind this within a project are the source maps of a version, each of a packed file. */
const MAPS = /^maps\/(?<version>[^/]+)(?:\/(?<file>.+))?$/

type Behind = {
  readonly project: (object: string) => ProjectInside
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly sentBy: SentBy
  readonly tooMany: (outcome: TooMany, name: string) => Response
  readonly note: (noted: Noted) => void
}

/** The source maps of a project come in here: docs/specs/007-problems/spots.md. */
export const MapsDoor = {
  of: ({ project, keyless, sentBy, tooMany, note }: Behind) => {
    /** The makers say which packed files a version has, and hear of which the source map is not here. */
    const announced = async (name: string, version: string, asked: Asked): Promise<Response> => {
      const sent = await sentBy(asked, MOST_OF_A_LIST)
      if (sent.words === null) return tooLong(MOST_OF_A_LIST, note)

      const reading = readMapList(sent.words)
      if ('refused' in reading) return say(400, reading.refused)

      const reached = reachedBy(sent).find((one) => one.name === name)
      const outcome =
        reached && (await project(reached.object).announceMaps(version, reading.read, reached.most))
      if (!outcome) return noProject()
      if ('tooMany' in outcome) return tooMany(outcome, name)

      note({ level: 'info', what: 'the source maps of a version were announced', project: name })
      return Response.json(outcome.wanted, { headers: GUARDS })
    }

    const sourceMap = async (
      name: string,
      { version = '', file }: Partial<Record<string, string>>,
      asked: Asked,
    ): Promise<Response> => {
      const { request } = asked
      if (request.method !== 'PUT') {
        return say(405, 'This takes the source map of a file.', { allow: 'PUT' })
      }
      if (asked.maker === null) return keyless(asked)
      const isOfVersion = Version.isName(version)
      if (isOfVersion && file === undefined) return announced(name, version, asked)
      if (!isOfVersion || file === undefined || !PackedSpot.isFile(file)) {
        return say(
          400,
          'the address has to be maps, a version and a script, such as maps/1.0.4/main.js',
        )
      }

      const sent = await sentBy(asked, MOST_OF_A_MAP)
      if (sent.words === null) return tooLong(MOST_OF_A_MAP, note)

      const reading = SourceMap.blocks(sent.words)
      if ('refused' in reading) return say(400, reading.refused)

      const reached = reachedBy(sent).find((one) => one.name === name)
      const outcome =
        reached &&
        (await project(reached.object).keepMap(
          version,
          file,
          { digest: await digestOf(sent.words), blocks: reading.read },
          reached.most,
        ))
      if (!outcome) return noProject()
      if ('tooMany' in outcome) return tooMany(outcome, name)
      if ('refused' in outcome) {
        note({
          level: 'warn',
          what: 'a source map was refused',
          project: name,
          why: outcome.refused,
        })
        return nothingChanged(outcome)
      }

      note({ level: 'info', what: 'a source map was handed over', project: name })
      return say(204, '')
    }

    /** What is there within a project, or null when it is no source map. */
    return (within: string): ((name: string, asked: Asked) => Promise<Response>) | null => {
      const ofMap = MAPS.exec(within)?.groups
      return ofMap === undefined ? null : (name, asked) => sourceMap(name, ofMap, asked)
    }
  },
} as const
