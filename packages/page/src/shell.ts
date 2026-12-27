import { Fact } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { howOf } from './sentence.ts'
import { styleOfAccount, styleOfProblem, styleWith, type Faces } from './style.ts'

/** What a page asks for by itself. */
export type Files = Faces & {
  readonly script: string
  /** The script of the page of an account. */
  readonly account: string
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
  /** Who reads it, by their name at GitHub, once they signed in. */
  readonly signedInAs?: string | undefined
  /** The names of the accounts that they are in. At home there are none. */
  readonly accounts?: readonly string[]
  /** Whether they may open one of their own. */
  readonly mayOpen?: boolean
}

const LOGO = html`<svg viewBox="0 0 34 16" aria-hidden="true">
  <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2.4" />
  <circle cx="25" cy="8" r="7.2" fill="currentColor" />
</svg>`

const GLASS = html`<svg class="glass" viewBox="0 0 16 16" aria-hidden="true">
  <circle cx="7" cy="7" r="5" />
  <path d="M11 11l4 4" />
</svg>`

const ICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34"><rect width="34" height="34" rx="8" fill="#0f1a1f"/><circle cx="10" cy="17" r="5" fill="none" stroke="#eef4f3" stroke-width="2.4"/><circle cx="24" cy="17" r="6.2" fill="#eef4f3"/></svg>')}`

const STYLES = { problem: styleOfProblem, account: styleOfAccount }

type Page = {
  readonly title: string
  /** Where the same is told as an agent reads it. */
  readonly asText: string
  readonly bar?: Html
  /** Which page has a look of its own besides. */
  readonly look?: keyof typeof STYLES
  /** Which problem it is about, beside the way home. */
  readonly whose?: Html
  readonly main: Html
}

const HOW = Fact.names
  .filter((name) => !Fact.hasAddress(name))
  .map((name) => html`<p class="sheet" id="${howOf(name)}" popover>${Fact.how(name)}</p>`)

const headOf = (title: string, files: Faces): Html =>
  html`<meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${title}</title>
    <link rel="icon" href="${ICON}" />
    <link rel="preload" href="${files.sentences}" as="font" type="font/woff2" crossorigin />
    <style>${{ html: styleWith(files) }}</style>`

const HOME = html`<a class="logo" href="/">${LOGO}Reflex</a>`

const homeOf = (whose: Html | undefined): Html =>
  whose === undefined
    ? HOME
    : html`<div class="whose">
        <a class="logo" href="/" aria-label="Reflex">${LOGO}</a>${whose}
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

/** What every page has around what it tells. */
export const shell = (
  { title, asText, bar, look, whose, main }: Page,
  { files, zone, signedInAs, accounts = [], mayOpen = false }: Setting,
): string =>
  html`<!doctype html>
    <html lang="en-GB" data-zone="${zone}" ${accounts.length === 1 && html`data-one`}>
      <head>
        ${headOf(title, files)}${look && html`<style>${{ html: STYLES[look] }}</style>`}
        <link rel="preload" href="${files.mono}" as="font" type="font/woff2" crossorigin />
        <script type="module" src="${look === 'account' ? files.account : files.script}"></script>
      </head>
      <body>
        <header class="top">
          ${homeOf(whose)}
          <nav aria-label="This page">
            ${bar}
            <a class="bar" id="to-find" href="/?find=" aria-label="Find"
              >${GLASS}<span class="wide">Find <kbd>/</kbd></span></a
            >
            <a class="bar${bar && ' wide'}" id="as-text" href="${asText}"
              >${whose ? 'As text' : 'As an agent reads it'} <kbd>T</kbd></a
            >
          </nav>
        </header>
        <main tabindex="-1">${main}</main>
        ${
          signedInAs !== undefined &&
          html`<footer class="foot">
            Signed in as ${signedInAs}.
            ${accounts.map((name) => html`<a href="/${name}">Account ${name}</a> `)}
            ${mayOpen && html`<a href="/_/account">Open an account</a>`}
            <a href="/_/sign-out">Sign out</a>
          </footer>`
        }
        ${HOW}
      </body>
    </html>`.html
