import { fieldFor } from './account.ts'
import { toCopy } from './beginning.ts'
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

/** How somebody who gets in nowhere has a Reflex all the same. */
const OF_YOUR_OWN =
  'https://github.com/webbertakken/reflex/blob/main/docs/instructions/open-a-reflex.md'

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
  readonly isFirst?: boolean
  /** The address that they came to, where they are again afterwards. */
  readonly backAt?: string
}

/** Somebody whom GitHub knows, and nobody here. */
type Stranger = {
  readonly name: string
  readonly number: number
  /** What they send to whoever can let them in. */
  readonly asks: string
  /** The account whose people can do that, or null where only whoever runs this Reflex can. */
  readonly account: string | null
  /** Where they try again, as themselves or as somebody else. */
  readonly again: string
  readonly other: string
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

const ASKS_LITTLE = html`<p>
  GitHub tells Reflex who you are, by your name and your number there. Reflex can read and change
  nothing else of yours there.
</p>`

const choiceOf = (where: string, button: string): Html =>
  html`<form method="post" action="/_/sign-out">
    <input type="hidden" name="where" value="${where}" /><button class="choice">${button}</button>
  </form>`

/** The pages of docs/specs/013-signing-in/signing-in.md. */
export const WayInHtml = {
  ofSignIn: (
    { says, below, button, to, isFramed, isFirst, backAt }: SignIn,
    files: Files,
  ): string => {
    const inAWindow = isFramed && html` target="_blank" rel="opener"`
    const link = html`<a class="choice first" href="${to}" ${inAWindow}>${GITHUB}${button}</a>`
    const choices = html`<div class="choices">
      ${link}<a class="choice" href="${REPOSITORY}">What Reflex is</a>
    </div>`
    const script = isFramed ? files.wayIn : undefined
    const back =
      backAt !== undefined &&
      html`<p class="address">Once you are signed in, you are back at <b>${backAt}</b></p>`
    const rest = html`${isFirst === true ? choices : link}${back}${ASKS_LITTLE}`
    return bareShell(`${says} Reflex`, mainOf(says, below, rest), files, { script, look: 'wayIn' })
  },

  /** For somebody who signed in, and whom nobody let in: whom they ask, in which words, and what comes after that. */
  ofStranger: ({ name, number, asks, account, again, other }: Stranger, files: Files): string => {
    const says = `Nobody has let ${name} in here yet.`
    const who = account === null ? 'whoever runs this Reflex' : 'whoever sent you here'
    const below = `GitHub knows you, so one thing is left: ${who} has to let you in.`
    const rest = html`<h2>
        ${account === null ? 'Ask whoever runs this Reflex' : 'Did somebody send you here?'}
      </h2>
      <p>
        ${
          account === null
            ? 'Send them this. They can let you open an account of your own.'
            : 'Send them this back. They let you in on the page of their account.'
        }
      </p>
      ${toCopy(asks, 'What to send them')}
      <p>Did they let you in? Then this opens what you came for.</p>
      <div class="choices">
        <a class="choice" href="${again}">Try it again</a
        ><a class="choice" href="${other}">Sign in as somebody else</a>
      </div>
      ${
        account !== null &&
        html`<p>
          Do you want to begin with a project of your own? An account opens here only for whom the
          owner of this Reflex named, by their number at GitHub. Yours is ${number}. You can also
          <a href="${OF_YOUR_OWN}">run a Reflex of your own</a>.
        </p>`
      }`
    const main = mainOf(says, below, rest)
    return bareShell(`${says} Reflex`, main, files, { script: files.wayIn, look: 'wayIn' })
  },

  /** For a browser at a Reflex that knows no app at GitHub, so that only keys open anything. */
  ofNobody: (files: Files): string => {
    const says = 'Nobody can sign in here yet.'
    const below = 'Whoever runs this Reflex has to give it an app at GitHub first.'
    const how = html`<a class="choice" href="${HOW}" target="_blank" rel="noreferrer"
      >How that is done</a
    >`
    return bareShell(`${says} Reflex`, mainOf(says, below, how), files, { look: 'wayIn' })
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
        label: 'The name stands in every address: small letters, digits and dashes',
        button: 'Open this account',
        isFirst: true,
        holds: proposed,
        most: 40,
        before: `${host}/`,
      },
    )
    const rest = html`${refused !== null && html`<p class="wrong" role="alert">Nothing changed: ${refused}.</p>`}
      ${field}
      <p class="foot">Signed in as ${signedInAs}. <a href="/_/sign-out">Sign out</a></p>`
    return bareShell(
      'Name your account. Reflex',
      mainOf(
        'Name your account.',
        'It holds your projects, such as a site, an app or a tool. Only you, your agents and whom you let in can see them, and it costs nothing.',
        rest,
      ),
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
