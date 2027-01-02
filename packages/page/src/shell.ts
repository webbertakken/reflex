import { Fact, type NoteTold } from '@reflex/handover'
import { isAwaited } from './awaited.ts'
import { notesBelow } from './daybook.ts'
import { FetchedAhead } from './fetched-ahead.ts'
import { html, type Html } from './html.ts'
import { KnownBy, type KnownFaces } from './known-by.ts'
import { Logo } from './logo.ts'
import { hasRounds } from './rounds-line.ts'
import { howOf } from './sentence.ts'
import {
  styleOfAccount,
  styleOfAwaited,
  styleOfBeside,
  styleOfDaybook,
  styleOfEverywhere,
  styleOfField,
  styleOfFound,
  styleOfFirst,
  styleOfHappened,
  styleOfLines,
  styleOfMeasured,
  styleOfNowhere,
  styleOfProblem,
  styleOfProject,
  styleOfReport,
  styleOfReports,
  styleOfRounds,
  styleOfTimed,
  styleOfThings,
  styleOfWayIn,
  styleWith,
  type Faces,
} from './style.ts'

/** What a page asks for by itself. */
export type Files = Faces & {
  readonly script: string
  /** The script of the page of an account, and of any other with words to take along. */
  readonly account: string
  /** The script of the pages of log lines and of errors. */
  readonly lines: string
  /** The script of the pages of signing in, where one is needed. */
  readonly wayIn: string
}

/** What a page needs besides what it tells. */
export type Setting = {
  readonly files: Files
  /** What was asked for in its address. */
  readonly asked: Readonly<Record<string, string>>
  /** The time zone of its times. */
  readonly zone: string
  /** When it was written, for a browser may show it some minutes later. */
  readonly at?: number
  /** Whether it was only fetched ahead, and so has to tell once somebody looks at it. */
  readonly tellsLook?: boolean
  /** Who reads it, by their name at GitHub, once they signed in. */
  readonly signedInAs?: string | undefined
  /** The names of the accounts that they are in. At home there are none. */
  readonly accounts?: readonly string[]
  /** Whether they may open one of their own. */
  readonly mayOpen?: boolean
  /** Whether there are log lines, and so faults in them. */
  readonly hasLines?: boolean
  /** Where the daybook is of what it tells, for a page that does not know that itself. */
  readonly daybook?: string | undefined
  /** What was written about what it tells, where that has no place of its own in it. */
  readonly notes?: readonly NoteTold[]
  /** What people know the projects by that it tells of. */
  readonly faces?: KnownFaces
}

const TRIANGLE = html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M8 2.5l6 11H2zM8 6.8v3M8 11.6v.01" />
</svg>`

const GLASS = html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
  <circle cx="7" cy="7" r="5" />
  <path d="M11 11l4 4" />
</svg>`

const PULSE = html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M1 8h3l2-5 4 10 2-5h3" />
</svg>`

const BOOK = html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
  <path d="M3.5 1.5h9v13h-9zM6 1.5v13M8.5 5h2M8.5 8h2" />
</svg>`

const STYLES = {
  first: styleOfFirst,
  project: styleOfProject,
  problem: styleOfProblem,
  report: styleOfReport,
  reports: styleOfReports,
  account: styleOfAccount,
  daybook: styleOfDaybook,
  happened: styleOfHappened,
  everywhere: styleOfEverywhere,
  field: styleOfField,
  lines: styleOfLines,
  measured: styleOfMeasured,
  nowhere: styleOfNowhere,
  found: styleOfFound,
  wayIn: styleOfWayIn,
}

/** Every style that a page may have, for whoever says that it may have no other. */
export const stylesWith = (faces: Faces): readonly string[] => [
  styleWith(faces),
  styleOfThings,
  ...Object.values(STYLES),
  styleOfTimed,
  styleOfRounds,
  styleOfAwaited,
  styleOfBeside,
]

/** The pages without a thing to decide, which need no style for any. */
const HAS_NO_THINGS: ReadonlySet<string | undefined> = new Set([
  'daybook',
  'everywhere',
  'happened',
  'field',
  'lines',
  'measured',
  'nowhere',
  'found',
  'reports',
])

type Page = {
  readonly title: string | Html
  /** Where the same is told as an agent reads it. */
  readonly asText: string
  readonly bar?: Html
  /** Where that is told which happens in what the page is about. */
  readonly happened?: string | undefined
  /** Where its daybook is, once anybody wrote in that. */
  readonly daybook?: string | undefined
  /** Which page has a look of its own besides. */
  readonly look?: keyof typeof STYLES | undefined
  /** Whether it tells how long something takes, or of steps. */
  readonly isTimed?: boolean | undefined
  /** What it is about, beside the way home. */
  readonly whose?: Html
  readonly main: Html
}

const HOW = Fact.names
  .filter((name) => !Fact.hasAddress(name))
  .map((name) => html`<p class="sheet" id="${howOf(name)}" popover>${Fact.how(name)}</p>`)

const headOf = (title: string | Html, files: Faces): Html =>
  html`<meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <link rel="icon" href="${Logo.icon}" />
    <link rel="preload" href="${files.sentences}" as="font" type="font/woff2" crossorigin />
    <style>${{ html: styleWith(files) }}</style>`

const HOME = html`<a class="logo" href="/">${Logo.mark}Reflex</a>`

const homeOf = (whose: Html | undefined): Html =>
  whose === undefined
    ? HOME
    : html`<div class="whose">
        <a class="logo" href="/" aria-label="Reflex">${Logo.mark}</a>${whose}
      </div>`

/** Around a page that tells nothing yet, for whoever is not let in. */
export const bareShell = (
  title: string,
  main: Html,
  files: Faces,
  {
    script,
    look,
  }: { readonly script?: string | undefined; readonly look?: keyof typeof STYLES } = {},
): string =>
  html`<!doctype html>
    <html lang="en-GB">
      <head>
        ${headOf(title, files)}${look && html`<style>${{ html: STYLES[look] }}</style>`}
        ${script !== undefined && html`<script type="module" src="${script}"></script>`}
      </head>
      <body>
        <header class="top">${HOME}</header>
        ${main}
      </body>
    </html>`.html

const scriptOf = (look: Page['look'], files: Files): string =>
  look === 'account' || look === 'lines'
    ? files[look]
    : look === 'nowhere'
      ? files.account
      : files.script

const styled = (style: string): Html => html`<style>${{ html: style }}</style>`

/** The styles that a page needs besides those that all have. */
const stylesFor = ({ look, isTimed, main }: Pick<Page, 'look' | 'isTimed' | 'main'>): Html =>
  html`${!HAS_NO_THINGS.has(look) && styled(styleOfThings)}${look && styled(STYLES[look])}${
    isTimed === true && styled(styleOfTimed)
  }${look !== 'measured' && hasRounds(main) && styled(styleOfRounds)}${
    isAwaited(main) && styled(styleOfAwaited)
  }`

const around = (
  { title, asText, bar, happened, daybook, look, isTimed, whose, main }: Page,
  {
    files,
    zone,
    at,
    tellsLook = false,
    signedInAs,
    accounts = [],
    mayOpen = false,
    hasLines = false,
    notes = [],
  }: Setting,
): Html =>
  html`<!doctype html>
    <html
      lang="en-GB"
      data-zone="${zone}"
      ${at !== undefined && html`data-at="${at}"`}
      ${tellsLook && html`data-ahead`}
      ${accounts.length === 1 && html`data-one`}
    >
      <head>
        ${headOf(title, files)}${stylesFor({ look, isTimed, main })}${
          notes.length > 0 && styled(styleOfBeside)
        }
        <link rel="preload" href="${files.mono}" as="font" type="font/woff2" crossorigin />
        <script type="module" src="${scriptOf(look, files)}"></script>
        ${FetchedAhead.inPage}
      </head>
      <body>
        <header class="top">
          ${homeOf(whose)}
          <nav aria-label="This page">
            ${bar}${
              happened !== undefined &&
              html`<a class="bar" id="to-happened" href="${happened}"
                >${PULSE}<span class="vh narrow">What happened</span
                ><span class="wide">What happened <kbd>H</kbd></span></a
              >`
            }
            ${
              happened !== undefined &&
              hasLines &&
              html`<a class="bar" id="to-errors" href="${happened.replace(/happened$/, 'errors')}"
                >${TRIANGLE}<span class="vh narrow">Errors</span
                ><span class="wide">Errors <kbd>E</kbd></span></a
              >`
            }
            ${
              daybook !== undefined &&
              html`<a class="bar" id="to-daybook" href="${daybook}"
                >${BOOK}<span class="vh narrow">Daybook</span
                ><span class="wide">Daybook <kbd>D</kbd></span></a
              >`
            }
            <a class="bar" id="to-find" href="/?find=" aria-label="Find"
              >${GLASS}<span class="wide">Find <kbd>/</kbd></span></a
            >
            <a class="bar${bar && ' wide'}" id="as-text" href="${asText}">As text <kbd>T</kbd></a>
          </nav>
        </header>
        <main tabindex="-1">${main}${notesBelow(notes)}</main>
        ${
          signedInAs !== undefined &&
          html`<footer class="foot">
            Signed in as ${signedInAs}.
            ${accounts.map((name) => html`<a href="/${name}">Account ${name}</a> `)}
            ${mayOpen && html`<a href="/_/account">Open an account of your own</a>`}
            <a href="/_/sign-out">Sign out</a>
          </footer>`
        }
        ${HOW}
      </body>
    </html>`

/** What every page has around what it tells. */
export const shell = (page: Page, setting: Setting): string =>
  KnownBy.fillIn(
    around({ ...page, daybook: page.daybook ?? setting.daybook }, setting).html,
    setting.faces ?? new Map(),
  )
