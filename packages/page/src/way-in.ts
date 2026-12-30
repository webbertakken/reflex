import { fieldFor } from './account.ts'
import { html, type Html } from './html.ts'
import { bareShell, type Files } from './shell.ts'

const GITHUB = html`<svg viewBox="0 0 16 16" aria-hidden="true">
  <path
    d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27s-1.36.09-2 .27c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.99 7.99 0 0 1 0 8c0-4.42 3.58-8 8-8Z"
  />
</svg>`

/** What whoever runs a Reflex reads to have people sign in. */
const HOW =
  'https://github.com/webbertakken/reflex/blob/main/docs/specs/013-signing-in/signing-in.md#what-github-is-asked'

const REPOSITORY = 'https://github.com/webbertakken/reflex'

/** Why somebody is not let in, and the way to try. */
type SignIn = {
  readonly says: string
  readonly below: string
  readonly button: string
  /** Where that button leads. */
  readonly to: string
  /** Other software shows this in a frame, so a window signs in for it. */
  readonly isFramed: boolean
  /** Whether whoever reads it may not know yet what Reflex is. */
  readonly isFrontDoor?: boolean
}

type Opening = {
  readonly signedInAs: string
  /** The name that stands in the field. */
  readonly proposed: string
  readonly host: string
  readonly refused: string | null
}

/** An answer that is no page, and the ways on from there. */
type Answer = {
  readonly says: string
  readonly below: string
  readonly ways: readonly { readonly to: string; readonly name: string }[]
}

const mainOf = (says: string, below: string, rest?: Html, pass?: string): Html =>
  html`<main class="way-in" ${pass !== undefined && html` data-pass="${pass}"`}>
    <h1>${says}</h1>
    <p class="below">${below}</p>
    ${rest}
  </main>`

const choiceOf = (where: string, button: string): Html =>
  html`<form method="post" action="/_/sign-out">
    <input type="hidden" name="where" value="${where}" /><button class="choice">${button}</button>
  </form>`

/** The pages of docs/specs/013-signing-in/signing-in.md. */
export const WayInHtml = {
  ofSignIn: ({ says, below, button, to, isFramed, isFrontDoor }: SignIn, files: Files): string => {
    const inAWindow = isFramed && html` target="_blank" rel="opener"`
    const link = html`<a class="choice first" href="${to}" ${inAWindow}>${GITHUB}${button}</a>`
    const choices = html`<div class="choices">
      ${link}<a class="choice" href="${REPOSITORY}">What Reflex is</a>
    </div>`
    const script = isFramed ? files.wayIn : undefined
    const main = mainOf(says, below, isFrontDoor === true ? choices : link)
    return bareShell(`${says} Reflex`, main, files, { script })
  },

  /** For a browser at a Reflex that knows no app at GitHub, so that only keys open anything. */
  ofNobody: (files: Files): string => {
    const says = 'Nobody can sign in here yet.'
    const below = 'Whoever runs this Reflex has to give it an app at GitHub first.'
    const how = html`<a class="choice" href="${HOW}" target="_blank" rel="noreferrer"
      >How that is done</a
    >`
    return bareShell(`${says} Reflex`, mainOf(says, below, how), files)
  },

  /** What a window shows that signed in for a frame, until its script hands this pass over. */
  ofPass: (pass: string, files: Files): string => {
    const main = mainOf(
      'You are signed in.',
      'Go back to where you came from. This window can be closed.',
      undefined,
      pass,
    )
    return bareShell('You are signed in. Reflex', main, files, { script: files.wayIn })
  },

  /** Where somebody opens an account of their own. */
  ofOpening: ({ signedInAs, proposed, host, refused }: Opening, files: Files): string => {
    const field = fieldFor(
      '/_/account',
      {},
      {
        id: 'name',
        name: 'name',
        label: 'Its name: small letters, digits and dashes',
        button: 'Open it',
        holds: proposed,
        most: 40,
        before: `${host}/`,
      },
    )
    const rest = html`${refused !== null && html`<p class="wrong" role="alert">Nothing changed: ${refused}.</p>`}
      ${field}
      <p class="foot">Signed in as ${signedInAs}. <a href="/_/sign-out">Sign out</a></p>`
    return bareShell(
      'Open an account. Reflex',
      mainOf('Open an account', 'It holds your projects. Only whom you let in can see them.', rest),
      files,
      { look: 'account' },
    )
  },

  /** What was answered in words alone, for whoever reads it in a browser. */
  ofAnswer: ({ says, below, ways }: Answer, files: Files): string => {
    const choices = html`<div class="choices">
      ${ways.map(({ to, name }) => html`<a class="choice" href="${to}">${name}</a>`)}
    </div>`
    return bareShell(`${says} Reflex`, mainOf(says, below, choices), files)
  },

  ofSignOut: (name: string, files: Files): string => {
    const choices = html`<div class="choices">
      ${choiceOf('here', 'In this browser')}${choiceOf('everywhere', 'Everywhere')}
    </div>`
    return bareShell(
      'Sign out. Reflex',
      mainOf('Sign out', `You are signed in as ${name}.`, choices),
      files,
    )
  },
} as const
