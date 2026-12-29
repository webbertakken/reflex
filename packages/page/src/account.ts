import { Begins, Wording, type AccountPage, type CameOf, type EndedAccount } from '@reflex/handover'
import { html, type Html } from './html.ts'
import { Sentence } from './sentence.ts'
import { section } from './table.ts'

type Fields = Readonly<Record<string, string | number>>

/** Where something can be done, and what somebody did there last. */
type Where = { readonly to: string; readonly cameOf: CameOf | null }

const hidden = (fields: Fields): readonly Html[] =>
  Object.entries(fields).map(
    ([name, value]) => html`<input type="hidden" name="${name}" value="${value}" />`,
  )

/** Something to press, which works without a script. */
const press = (
  { to }: Where,
  fields: Fields,
  button: string,
  { about = '', isFirst = false }: { readonly about?: string; readonly isFirst?: boolean } = {},
): Html =>
  html`<form method="post" action="${to}">
    ${hidden(fields)}<button class="choice${isFirst && ' first'}">
      ${button}${about !== '' && html`<span class="vh"> ${about}</span>`}
    </button>
  </form>`

type Field = {
  readonly id: string
  readonly name: string
  readonly label: string
  readonly button: string
  readonly type?: 'text' | 'url'
  readonly holds?: string
  readonly most: number
  readonly before?: string
}

/** Something to write down, with what is done with it beside it. */
export const fieldFor = (to: string, does: Fields, field: Field): Html =>
  html`<form method="post" action="${to}" class="field">
    <label for="${field.id}">${field.label}</label>
    <div>
      ${field.before !== undefined && html`<span class="before">${field.before}</span>`}
      <input
        id="${field.id}"
        name="${field.name}"
        type="${field.type ?? 'text'}"
        value="${field.holds ?? ''}"
        maxlength="${field.most}"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        required
      />
      <button class="choice">${field.button}</button>
    </div>
    ${hidden(does)}
  </form>`

const row = (name: Html | string, says: Html, act: Html | false = false): Html =>
  html`<li class="part">
    <div>
      <h3>${name}</h3>
      <p>${says}</p>
    </div>
    ${act}
  </li>`

/** Words that somebody takes along as they are. */
const toCopy = (words: string, what: string): Html =>
  html`<div class="copy">
    <pre tabindex="0" aria-label="${what}">${words}</pre>
  </div>`

/** What came of the last thing that was done in this part. */
const cameOfIn = (at: CameOf['at'], { cameOf }: Where): Html | false => {
  if (cameOf?.at !== at) return false
  return 'refused' in cameOf
    ? html`<p class="wrong" role="alert">Nothing changed: ${cameOf.refused}.</p>`
    : html`<div class="once" role="status">
        <p>${Wording.text(cameOf.says)}</p>
        ${cameOf.secret !== null && toCopy(cameOf.secret, 'The secret')}
      </div>`
}

/** All that happens until a project tells something, and who does it: docs/instructions/set-up-telemetry.md. */
const stepsOf = (
  begins: string,
  {
    first,
    last,
    agents,
  }: { readonly first: Html | false; readonly last: string; readonly agents: string },
): Html =>
  html`<ol class="steps">
      ${first}
      <li>Hand the words below to an agent that works in the repository of the project.</li>
      <li>It sets up what needs no choice, such as the errors that nothing caught.</li>
      <li>It shows you what more can be counted, and you choose.</li>
      <li>
        It hands over all that the project may tell. From then on the project stands on this page.
      </li>
      <li>${last} This page says when its first message came.</li>
      <li><a href="${agents}">Set up agents</a> for its tasks, once for all projects.</li>
    </ol>
    ${toCopy(begins, 'The words for an agent')}`

/** The same in an account, whose key the agent needs. */
const stepsIn = ({ keys, begins }: AccountPage): Html =>
  stepsOf(begins, {
    first: html`<li>
      ${
        keys[0]?.isThere
          ? 'Keep the key for agents and releases at hand, for the agent will ask for it.'
          : 'Make the key for agents and releases, for the agent will ask for it.'
      }
    </li>`,
    last: 'You bring out that version.',
    agents: '#listener',
  })

/** How somebody at home begins, who needs neither an account nor a key. */
export const beginsAtHome = (begins: string): Html =>
  section(
    'begin',
    'How the first one begins',
    stepsOf(begins, {
      first: false,
      last: 'You run that version on this machine.',
      agents: Begins.agents,
    }),
  )

const projectsOf = (page: AccountPage): Html => {
  const { projects, most, before } = page
  return projects.length === 0
    ? section('begin', 'How the first one begins', stepsIn(page))
    : section(
        'projects',
        'Projects',
        html`<ul>
            ${projects.map(({ project, says, follows }) =>
              row(
                html`<a href="/${project}">${Sentence.name(project)}</a>`,
                html`${Sentence.of(says)}${follows && html`<br /><b>${Wording.text(follows)}</b>`}`,
                html`<a class="kept" href="/${project}/kept.json" download
                  >As JSON<span class="vh"> ${project}</span></a
                >`,
              ),
            )}
          </ul>
          <p class="more">${Wording.text(most)}</p>
          ${before && html`<p class="more">${Wording.text(before)}</p>`}
          <details class="another">
            <summary>Begin another one</summary>
            ${stepsIn(page)}
          </details>`,
      )
}

const keysOf = ({ keys, projects }: AccountPage, where: Where): Html =>
  section(
    'keys',
    'Keys',
    html`${cameOfIn('keys', where)}
      <ul>
        ${keys.map(({ of, name, is, says, isThere, older, after }) =>
          row(
            name,
            html`${Sentence.of(says)} ${is} ${older && html`<br />${Sentence.of(older)}`}`,
            html`<div class="acts">
              ${press(where, { does: 'key', of, after }, isThere ? 'Make a new one' : 'Make it', {
                about: name,
                // Nothing can begin before there is this one.
                isFirst: !isThere && of === 'makers' && projects.length === 0,
              })}
              ${older && press(where, { does: 'end old keys', of }, 'End the older one now', { about: name })}
            </div>`,
          ),
        )}
      </ul>`,
  )

const atGitHub = (name: string): Html => html`<a href="https://github.com/${name}">${name}</a>`

const peopleOf = ({ people, expected }: AccountPage, where: Where): Html => {
  return section(
    'people',
    'People',
    html`${cameOfIn('people', where)}
      <ul>
        ${people.map(({ number, name, says, isReader }) =>
          row(
            atGitHub(name),
            Sentence.of(says),
            people.length > 1 &&
              press(where, { does: 'take out', number }, isReader ? 'Leave' : 'Take out', {
                about: name,
              }),
          ),
        )}
        ${expected.map(({ name, says }) =>
          row(
            atGitHub(name),
            Sentence.of(says),
            press(where, { does: 'expect no more', name }, 'Take back', { about: name }),
          ),
        )}
      </ul>
      ${fieldFor(
        where.to,
        { does: 'let in' },
        { id: 'whom', name: 'name', label: 'Their name at GitHub', button: 'Let in', most: 100 },
      )}`,
  )
}

const listenerOf = ({ listener, setsUpAgents }: AccountPage, where: Where): Html =>
  section(
    'listener',
    'Who listens',
    html`${cameOfIn('listener', where)}
      <ul>
        ${row(
          listener.address ?? 'Nobody',
          Sentence.of(listener.says),
          listener.address !== null && press(where, { does: 'listen', address: '' }, 'Tell nobody'),
        )}
      </ul>
      ${fieldFor(
        where.to,
        { does: 'listen' },
        {
          id: 'address',
          name: 'address',
          label: listener.address === null ? 'An address with https' : 'Another address with https',
          button: 'Tell it',
          type: 'url',
          most: 500,
        },
      )}
      <details class="another">
        <summary>Set up agents for the tasks</summary>
        <ol class="steps">
          <li>Hand the words below to an agent on the machine where the work is to be done.</li>
          <li>It asks you which agent does the work, how far that may go, and what starts it.</li>
          <li>It does a first task with you, which changes nothing.</li>
          <li>It lets the work start by itself, and tries what can go wrong.</li>
        </ol>
        ${toCopy(setsUpAgents, 'The words that set up agents')}
      </details>`,
  )

const endingOf = ({ account, projects, ended }: AccountPage, where: Where): Html =>
  section(
    'ending',
    'Ending',
    html`${cameOfIn('ending', where)}
      ${
        ended.length > 0 &&
        html`<ul>
          ${ended.map(({ project, says }) =>
            row(
              Sentence.name(project),
              Sentence.of(says),
              press(where, { does: 'take back', what: project }, 'Take it back', {
                about: project,
              }),
            ),
          )}
        </ul>`
      }
      <details class="another" ${where.cameOf?.at === 'ending' && 'open'}>
        <summary>
          ${projects.length > 0 ? 'End a project, or the account' : 'End the account'}
        </summary>
        <p>
          What is ended takes no message from then on. It can be taken back for 30 days, and after
          that it is gone for good.
        </p>
        ${fieldFor(
          where.to,
          { does: 'end' },
          {
            id: 'what',
            name: 'what',
            label: projects[0]
              ? `Type ${projects[0].project} to end that project, or ${account} to end all of it`
              : `Type ${account} to end the account`,
            button: 'End it',
            most: 81,
          },
        )}
      </details>`,
  )

/** The page of an account that was ended, on which it can be taken back and nothing else. */
export const endedOf = ({ account, says, below }: EndedAccount, cameOf: CameOf | null): Html => {
  const where = { to: `/${account}`, cameOf }
  return html`<h1>${Wording.text(says)}</h1>
    <p class="below">${Sentence.of(below)}</p>
    ${cameOf && cameOfIn(cameOf.at, where)}
    <div class="back">
      ${press(where, { does: 'take back', what: account }, 'Take it back', { isFirst: true })}
    </div>`
}

/** The page of docs/specs/014-accounts/accounts.md, "Its page". */
export const accountOf = (page: AccountPage, cameOf: CameOf | null): Html => {
  const where = { to: `/${page.account}`, cameOf }
  const [keys, rest] = [
    keysOf(page, where),
    html`${peopleOf(page, where)}${listenerOf(page, where)}${endingOf(page, where)}`,
  ]
  const isNew = page.projects.length === 0
  return html`<h1>${Wording.text(page.says)}</h1>
    <p class="below">${Sentence.of(page.below)}</p>
    <div class="account side">
      <div>${isNew && keys}${projectsOf(page)}</div>
      <div>${!isNew && keys}${rest}</div>
    </div>`
}
