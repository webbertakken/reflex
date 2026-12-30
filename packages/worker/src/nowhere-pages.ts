import { NowherePage, PageText } from '@reflex/handover'
import { PageHtml, type KnownFaces } from '@reflex/page'
import type { AccountsInside } from './accounts-inside.ts'
import type { Asked } from './asked.ts'
import type { InBothWays } from './pages.ts'
import { wantsHtml } from './say.ts'
import type { Maker } from './way-in.ts'

type Behind = {
  readonly accounts: AccountsInside
  readonly inBothWays: InBothWays
  readonly keepsLines: boolean
  readonly now: () => number
}

/** What was ended is only looked up in the account that the address names. */
const reachableBy = async (
  { accounts: seen }: Maker,
  path: string,
  { accounts, now }: Behind,
): Promise<Parameters<typeof NowherePage.of>[0]['accounts']> =>
  Promise.all(
    seen.map(async ({ name, projects }) => {
      const isMeant = name !== '' && path.startsWith(`/${name}/`)
      const whole = isMeant ? (await accounts.whole(name, now())).projects : []
      return {
        name,
        projects: projects.map((project) => project.name),
        ended: whole.flatMap((one) =>
          one.gone === null ? [] : { name: one.name, gone: one.gone },
        ),
      }
    }),
  )

/** By what an account is called today. */
const pathOf = ({ accounts }: Maker, { pathname }: URL): string => {
  const [, first = '', ...rest] = pathname.split('/')
  const today = accounts.find(({ formerly }) => formerly.includes(first))
  return ['', today?.name ?? first, ...rest].join('/')
}

/** Whoever reads in words gets the page, and a program that only wants something done one sentence. */
const isReader = ({ request, url }: Asked): boolean =>
  request.method === 'GET' &&
  (wantsHtml(request) ||
    url.searchParams.get('as') === 'text' ||
    request.headers.get('accept')?.includes('text/markdown') === true)

/** Says where somebody can go on who asked for what is not there. */
export const NowherePages = {
  of:
    (behind: Behind) =>
    async (answer: Response, asked: Asked): Promise<Response> => {
      const { maker, url } = asked
      if (answer.status !== 404 || maker === null || !isReader(asked)) return answer

      const path = pathOf(maker, url)
      const reachable = await reachableBy(maker, path, behind)
      return behind.inBothWays(
        asked,
        async (_, clock) => {
          const pageBy = (faces: KnownFaces): NowherePage =>
            NowherePage.of({
              origin: url.origin,
              path,
              accounts: reachable,
              reader: maker.by === 'person' ? maker.person.name : null,
              keepsLines: behind.keepsLines,
              calledBy: (project) => faces.get(project)?.name,
              clock,
            })
          return {
            text: (faces) => PageText.ofNowhere(pageBy(faces)),
            html: (setting) => PageHtml.ofNowhere(pageBy(setting.faces), setting),
          }
        },
        { status: 404, isOfAll: true },
      )
    },
} as const
