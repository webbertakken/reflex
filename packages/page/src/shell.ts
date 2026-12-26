import { Fact } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { howOf } from './sentence.ts'
import { styleWith, type Faces } from './style.ts'

/** What a page needs besides what it tells. */
export type Setting = {
  readonly files: Faces & { readonly script: string }
  /** What was asked for in its address. */
  readonly asked: Readonly<Record<string, string>>
  /** The time zone of its times. */
  readonly zone: string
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

type Page = {
  readonly title: string
  /** Where the same is told as an agent reads it. */
  readonly asText: string
  readonly bar?: Html
  readonly main: Html
}

const HOW = Fact.names
  .filter((name) => !Fact.hasAddress(name))
  .map((name) => html`<p class="sheet" id="${howOf(name)}" popover>${Fact.how(name)}</p>`)

/** What every page has around what it tells. */
export const shell = ({ title, asText, bar, main }: Page, { files, zone }: Setting): string =>
  html`<!doctype html>
    <html lang="en-GB" data-zone="${zone}">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>${title}</title>
        <link rel="icon" href="${ICON}" />
        <link rel="preload" href="${files.sentences}" as="font" type="font/woff2" crossorigin />
        <link rel="preload" href="${files.mono}" as="font" type="font/woff2" crossorigin />
        <style>${{ html: styleWith(files) }}</style>
        <script type="module" src="${files.script}"></script>
      </head>
      <body>
        <header class="top">
          <a class="logo" href="/">${LOGO}Reflex</a>
          <nav aria-label="This page">
            ${bar}
            <a class="bar" id="to-find" href="/?find=" aria-label="Find"
              >${GLASS}<span class="wide">Find <kbd>/</kbd></span></a
            >
            <a class="bar${bar && ' wide'}" id="as-text" href="${asText}"
              >As an agent reads it <kbd>T</kbd></a
            >
          </nav>
        </header>
        <main tabindex="-1">${main}</main>
        ${HOW}
      </body>
    </html>`.html
