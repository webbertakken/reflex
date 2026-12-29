import type { Noted, Strangers } from '@reflex/strangers'
import type { Asked } from './asked.ts'
import type { ProjectInside } from './project-inside.ts'
import { GUARDS, noProject, say } from './say.ts'

type Behind = {
  /** Counts how often this is asked for, by project. */
  readonly exports: Strangers
  readonly reach: (name: string, asked: Asked) => ProjectInside | null
  readonly keyless: (asked: Asked) => Promise<Response>
  readonly now: () => number
  readonly note: (noted: Noted) => void
}

/** All that is kept of a project, for whoever takes it along. At home its database is a file already. */
export const TakenAlong = {
  /** Where it is within its project. */
  at: 'kept.json',

  by:
    ({ exports, reach, keyless, now, note }: Behind) =>
    async (name: string, asked: Asked): Promise<Response> => {
      const { maker } = asked
      if (maker === null) return keyless(asked)
      const inside = reach(name, asked)
      if (inside === null) return noProject()
      const wait = exports.waitOf(name)
      if (wait > 0) {
        const says = `All that is kept is given ${exports.mostAMinute} times a minute.`
        return say(429, says, { 'retry-after': `${wait}` })
      }
      const kept = await inside.asJson()
      if (!kept) return noProject()

      const by = maker.by === 'person' && { who: maker.person.number }
      note({ level: 'info', what: 'somebody took along what is kept', project: name, ...by })
      const called = `${name.replace('/', '-')}-${new Date(now()).toISOString().slice(0, 10)}.json`
      const headers = {
        'content-type': 'application/json',
        'content-disposition': `attachment; filename="${called}"`,
      }
      return new Response(kept, { headers: { ...GUARDS, ...headers } })
    },
} as const
