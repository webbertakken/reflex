import { html, type Html } from './html.ts'
import { bareShell } from './shell.ts'
import type { Faces } from './style.ts'

const GITHUB = html`<svg viewBox="0 0 16 16" aria-hidden="true">
  <path
    d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27s-1.36.09-2 .27c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.99 7.99 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
  />
</svg>`

/** Why somebody is not let in, and the way to try. */
type SignIn = {
  readonly says: string
  readonly below: string
  readonly button: string
  /** Where that button leads. */
  readonly to: string
}

const pageOf = (says: string, rest: Html, files: Faces): string =>
  bareShell(
    `${says} Reflex`,
    html`<div class="way-in">
      <h1>${says}</h1>
      ${rest}
    </div>`,
    files,
  )

const choiceOf = (where: string, button: string): Html =>
  html`<form method="post" action="/_/sign-out">
    <input type="hidden" name="where" value="${where}" /><button class="choice">${button}</button>
  </form>`

/** The pages of docs/specs/013-signing-in/signing-in.md. */
export const WayInHtml = {
  ofSignIn: ({ says, below, button, to }: SignIn, files: Faces): string =>
    pageOf(
      says,
      html`<p class="below">${below}</p>
        <p><a class="choice first" href="${to}">${GITHUB}${button}</a></p>`,
      files,
    ),

  ofSignOut: (name: string, files: Faces): string => {
    return pageOf(
      'Sign out',
      html`<p class="below">You are signed in as ${name}.</p>
        <div class="choices">
          ${choiceOf('here', 'In this browser')}${choiceOf('everywhere', 'Everywhere')}
        </div>`,
      files,
    )
  },
} as const
