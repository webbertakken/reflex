import {
  Wording,
  type AccountPage,
  type Beginning,
  type CameOf,
  type EndedAccount,
  type NowherePage,
} from '@reflex/handover'
import { accountOf, awaitedProjectOf, endedOf } from './account.ts'
import type { Html } from './html.ts'
import { nowhereOf } from './nowhere.ts'
import { shell, type Setting } from './shell.ts'

const pageOf = (
  {
    says,
    asText,
    look,
  }: Pick<AccountPage, 'says'> & {
    readonly asText: string
    readonly look: 'account' | 'nowhere'
  },
  main: Html,
  setting: Setting,
): string => shell({ title: `${Wording.text(says)} Reflex`, asText, look, main }, setting)

/** The pages that tell who can reach what, and where nothing is to be reached. */
export const AccountHtml = {
  /** An account, with what came of what somebody just did there. */
  of: (page: AccountPage, cameOf: CameOf | null, setting: Setting): string =>
    pageOf(
      { says: page.says, asText: `/${page.account}?as=text`, look: 'account' },
      accountOf(page, cameOf),
      setting,
    ),

  /** A project before its first message, which shows itself once that came. */
  ofAwaited: (project: string, page: Beginning, setting: Setting): string =>
    shell(
      {
        title: `${Wording.text(page.says)} Reflex`,
        asText: `/${project}?as=text`,
        look: 'account',
        happened: `/${project}/happened`,
        main: awaitedProjectOf(page, `/${project}`),
      },
      setting,
    ),

  /** An account that somebody ended, with why it was not taken back or changed. */
  ofEnded: (page: EndedAccount, cameOf: CameOf | null, setting: Setting): string =>
    pageOf(
      { says: page.says, asText: `/${page.account}?as=text`, look: 'account' },
      endedOf(page, cameOf),
      setting,
    ),

  /** Where nothing is, or nothing that somebody may see. */
  ofNowhere: (page: NowherePage, setting: Setting): string =>
    pageOf(
      { says: page.says, asText: '?as=text', look: 'nowhere' },
      nowhereOf(page, setting),
      setting,
    ),
} as const
