import {
  Begins,
  Wording,
  type AccountPage,
  type Beginning,
  type CameOf,
  type EndedAccount,
  type KeyShown,
  type KeyUsed,
  type ProjectOfAccount,
} from '@reflex/handover'
import { beginningOf, SETS_UP, stepsOf, toCopy } from './beginning.ts'
import { html, type Html } from './html.ts'
import { KnownBy } from './known-by.ts'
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
  /** Whether it is the one thing to do there. */
  readonly isFirst?: boolean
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
      <button class="choice${field.isFirst === true && ' first'}">${field.button}</button>
    </div>
    ${hidden(does)}
  </form>`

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

/** Whether what came of a key stands in the step that makes it. */
const isInSteps = ({ cameOf }: Where, beginning: AccountPage['beginning']): boolean =>
  cameOf?.at === 'keys' &&
  ('refused' in cameOf ? beginning?.stands === 'key' : cameOf.of === 'makers' && beginning !== null)

/** The page of a project before its first message, on which nothing else could be told. */
export const awaitedProjectOf = (page: Beginning, at: string): Html =>
  html`<h1>${Sentence.of(page.says)}</h1>
    <p class="below">${Sentence.plain(page.below)}</p>
    ${beginningOf(page, at)}`

/** How somebody at home begins, who needs neither an account nor a key. */
export const beginsAtHome = (begins: Beginning): Html =>
  html`${beginningOf(begins, '/')}
    <p class="more">
      <a href="${Begins.agents}">Set up agents</a> that do the repairs, once for all projects.
    </p>`

/** So many are still counted at a glance. */
const PIPS = 40

const pipsOf = ({ has, most }: AccountPage['room']): Html | false =>
  most <= PIPS &&
  html`<span class="pips" aria-hidden="true"
    >${Array.from({ length: most }, (_, nth) => html`<i class="${nth < has && 'has'}"></i>`)}</span
  >`

/** How much of what it may tell a project told, as a bar. */
const fillOf = ({ project, share, percent, says, follows }: ProjectOfAccount): Html =>
  html`<li class="fill${follows !== null && ' near'}">
    ${KnownBy.face(project)}
    <h3><a href="/${project}">${Sentence.name(project)}</a></h3>
    <b class="percent">${percent}</b>
    ${
      share !== null &&
      html`<svg class="bar-of" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
        <path class="all" d="M0 .5H100" />
        <path d="M0 .5H${Math.max(share > 0 ? 0.6 : 0, share * 100).toFixed(1)}" />
      </svg>`
    }
    <p>
      ${Wording.text(says)}${follows && html` <b class="bad">${Wording.text(follows)}</b>`}
      <a class="kept" href="/${project}/kept.json" download
        >Download its data<span class="vh">, all that is kept of ${project}</span></a
      >
    </p>
  </li>`

const projectsOf = (page: AccountPage): Html => {
  const { projects, room, before, month, bound, next } = page
  return section(
    'projects',
    `Messages in ${month}`,
    html`<p class="lead">${Wording.text(bound)}</p>
      <ul class="fills">
        ${projects.map(fillOf)}
      </ul>
      <p class="more">${pipsOf(room)}${Wording.text(room.says)}</p>
      ${before && html`<p class="more">${Wording.text(before)}</p>`}
      <details class="another">
        <summary>Add a project</summary>
        ${stepsOf(next, {
          key: next.stands === 'agent' && html`<p><a href="#keys">The keys</a></p>`,
        })}
      </details>`,
  )
}

const KEY = html`<span class="face key-face" aria-hidden="true"
  ><svg class="glass" viewBox="0 0 16 16">
    <circle cx="5" cy="11" r="3" />
    <path d="M7.2 8.8L14 2M11 5l2 2" /></svg
></span>`

const personFace = (name: string, isHere: boolean): Html =>
  html`<span class="face person${!isHere && ' awaited'}" aria-hidden="true"
    >${name.slice(0, 1).toUpperCase()}</span
  >`

/** Somebody or something that gets in, with what can be done about it beside that. */
const one = (face: Html, name: Html | string, says: Html, act: Html | false = false): Html =>
  html`<li class="part">
    ${face}
    <div>
      <h3>${name}</h3>
      ${says}
    </div>
    ${act}
  </li>`

const whereOf = ({ project }: KeyUsed): Html =>
  project === null
    ? html`<span class="by">the tasks of all projects</span>`
    : html`<span class="by">${KnownBy.smallFace(project)}${Sentence.name(project)}</span>`

/** What each way to replace a key brings stands before it is pressed. */
const replaceOf = ({ of, name, goesTo, replacing, after }: KeyShown, where: Where): Html =>
  html`<details class="another replace">
    <summary>
      <span class="choice">Replace it<span class="vh"> ${name}</span></span>
      <span>The old one stops at once, or a day later.</span>
    </summary>
    <ul>
      ${replacing.map(
        ({ does, when, brings, button }) =>
          html`<li>
            <h4>${when}</h4>
            <p>${brings}</p>
            ${press(where, { does, of, after }, button, { about: name })}
          </li>`,
      )}
    </ul>
    <p>The new one is shown here once. ${goesTo}</p>
  </details>`

const keyRow = (key: KeyShown, where: Where): Html => {
  const { of, name, may, says, isThere, uses, older, after } = key
  return one(
    KEY,
    name,
    html`<p>${may}</p>
      ${isThere && html`<p>${Wording.text(says)}</p>`}
      ${uses.length > 0 && html`<p class="used"><span>Used by</span>${uses.map(whereOf)}</p>`}
      ${
        older &&
        html`<div class="older">
          <p>${Wording.text(older.says)}</p>
          <ul>
            ${older.still.map(
              (used) =>
                html`<li>
                  <i class="shape" aria-hidden="true"></i>${whereOf(used)} used the old one
                  ${Wording.text(used.says)}
                </li>`,
            )}
            ${older.moved.map(
              (used) =>
                html`<li>
                  <i class="shape better" aria-hidden="true"></i>${whereOf(used)} has the new one
                </li>`,
            )}
          </ul>
          ${press(where, { does: 'end old keys', of }, 'Close the old one now', { about: name })}
        </div>`
      }
      ${isThere && replaceOf(key, where)}`,
    !isThere && press(where, { does: 'key', of, after }, 'Make it', { about: name }),
  )
}

const atGitHub = (name: string): Html => html`<a href="https://github.com/${name}">${name}</a>`

const keysOf = ({ keys, beginning }: AccountPage, where: Where): Html =>
  html`<div id="keys">
    ${!isInSteps(where, beginning) && cameOfIn('keys', where)}
    <ul>
      ${keys
        // That one is the first step.
        .filter(({ of }) => beginning?.stands !== 'key' || of !== 'makers')
        .map((key) => keyRow(key, where))}
    </ul>
  </div>`

/** The first step, in which the key is made and shown, for it is needed in the one after it. */
const firstKeyOf = ({ beginning, keys }: AccountPage, where: Where): Html => {
  const make = (button: string, isFirst = false) =>
    keys
      .filter(({ of }) => of === 'makers')
      .map(({ of, after }) => press(where, { does: 'key', of, after }, button, { isFirst }))
  const lost = html`<div class="lost"><span>Is it lost?</span>${make('Make another')}</div>`
  return html`${isInSteps(where, beginning) && cameOfIn('keys', where)}${
    beginning?.stands === 'key'
      ? make('Make the key', true)
      : !isInSteps(where, beginning) && beginning?.stands === 'agent' && lost
  }`
}

const peopleOf = ({ people, expected }: AccountPage, where: Where): Html =>
  html`<div id="people">
    ${cameOfIn('people', where)}
    <ul>
      ${people.map(({ number, name, says, isReader }) =>
        one(
          personFace(name, true),
          atGitHub(name),
          html`<p>${Wording.text(says)}</p>`,
          people.length > 1 &&
            press(where, { does: 'take out', number }, isReader ? 'Leave' : 'Take out', {
              about: name,
            }),
        ),
      )}
      ${expected.map(({ name, says }) =>
        one(
          personFace(name, false),
          atGitHub(name),
          html`<p>${Wording.text(says)}</p>`,
          press(where, { does: 'expect no more', name }, 'Withdraw', { about: name }),
        ),
      )}
    </ul>
    <details class="another" ${where.cameOf?.at === 'people' && 'open'}>
      <summary>Let somebody in</summary>
      ${fieldFor(
        where.to,
        { does: 'let in' },
        {
          id: 'whom',
          name: 'name',
          label: 'Their name at GitHub',
          button: 'Let in',
          most: 100,
        },
      )}
    </details>
  </div>`

/** Who and what gets in here, which is one question for whoever asks it. */
const accessOf = (page: AccountPage, where: Where): Html =>
  html`<section aria-labelledby="access">
    <h2 id="access">Who and what gets in</h2>
    <p class="lead">Everybody here reads and decides everything.</p>
    ${peopleOf(page, where)}${keysOf(page, where)}
  </section>`

const BELL = html`<span class="face key-face" aria-hidden="true"
  ><svg class="glass" viewBox="0 0 16 16"><path d="M9 1L3 9h5l-1 6 6-8H8z" /></svg
></span>`

/** Whether the way to the first message holds those words now. */
const hasThemAbove = ({ beginning }: AccountPage): boolean =>
  beginning?.steps.some(({ is, stands }) => is === 'repairs' && stands === 'now') === true

const listenerOf = (page: AccountPage, where: Where): Html => {
  const { listener, setsUpAgents } = page
  const setsUp = html`<details class="another">
    <summary>Set up agents for the tasks</summary>
    <ol class="steps">
      <li>Hand the words below to an agent on the machine where the work is to be done.</li>
      <li>It asks you which agent does the work, how far that may go, and what starts it.</li>
      <li>It does a first task with you, which changes nothing.</li>
      <li>It lets the work start by itself, and tries what can go wrong.</li>
    </ol>
    ${toCopy(setsUpAgents, SETS_UP)}
  </details>`
  return section(
    'listener',
    'What starts an agent',
    html`${cameOfIn('listener', where)}
      <ul>
        ${one(
          BELL,
          listener.host ?? 'Nothing yet',
          html`<p>${Wording.text(listener.says)}</p>`,
          listener.address !== null &&
            press(where, { does: 'listen', address: '' }, 'Stop sending', { about: 'tasks there' }),
        )}
      </ul>
      <details class="another">
        <summary>
          ${listener.address === null ? 'Name an address for new tasks' : 'Send them to another address'}
        </summary>
        ${listener.address !== null && html`<p>Today it is <code>${listener.address}</code></p>`}
        ${fieldFor(
          where.to,
          { does: 'listen' },
          {
            id: 'address',
            name: 'address',
            label: 'An address with https, to which each new task is sent',
            button: 'Send tasks there',
            type: 'url',
            most: 500,
          },
        )}
      </details>
      ${!hasThemAbove(page) && setsUp}`,
  )
}

const endingOf = ({ account, projects, ended }: AccountPage, where: Where): Html =>
  section(
    'ending',
    'Delete',
    html`${cameOfIn('ending', where)}
      ${
        ended.length > 0 &&
        html`<ul>
          ${ended.map(({ project, says }) =>
            one(
              KnownBy.face(project),
              Sentence.name(project),
              html`<p>${Wording.text(says)}</p>`,
              press(where, { does: 'take back', what: project }, 'Restore', { about: project }),
            ),
          )}
        </ul>`
      }
      <details class="another" ${where.cameOf?.at === 'ending' && 'open'}>
        <summary>
          ${projects.length > 0 ? 'Delete a project, or this account' : 'Delete this account'}
        </summary>
        <p>
          It takes no message from then on. You can restore it for 30 days, and after that it is
          gone for good.
        </p>
        ${fieldFor(
          where.to,
          { does: 'end' },
          {
            id: 'what',
            name: 'what',
            label: projects[0]
              ? `Type ${projects[0].project} to delete that project, or ${account} to delete all of it`
              : `Type ${account} to delete the account`,
            button: 'Delete it',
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
      ${press(where, { does: 'take back', what: account }, 'Restore it', { isFirst: true })}
    </div>`
}

/** Who gets in and all else that can wait, folded away while a first message is waited for. */
const laterOf = (page: AccountPage, where: Where): Html => {
  const isAsked = where.cameOf !== null && !isInSteps(where, page.beginning)
  return html`<details class="another later" ${isAsked && 'open'}>
    <summary>Who and what gets in, and deleting</summary>
    <div class="account side">
      <div>${accessOf(page, where)}</div>
      <div>${listenerOf(page, where)}${endingOf(page, where)}</div>
    </div>
  </details>`
}

const wholeOf = (page: AccountPage, where: Where): Html =>
  html`<div class="account side">
    <div>${projectsOf(page)}</div>
    <div>${accessOf(page, where)}${listenerOf(page, where)}${endingOf(page, where)}</div>
  </div>`

/** The page of docs/specs/014-accounts/accounts.md, "Its page". */
export const accountOf = (page: AccountPage, cameOf: CameOf | null): Html => {
  const where = { to: `/${page.account}`, cameOf }
  const { beginning } = page
  // Until something is told there is nothing to say of messages.
  const isToldOf = beginning === null || beginning.stands === 'told'
  return html`<h1>${Sentence.of(page.says)}</h1>
    <p class="below">${Sentence.plain(page.below)}</p>
    ${beginning === null && html`<p class="onward"><a class="choice" href="/">See what goes wrong</a></p>`}
    ${beginning && beginningOf(beginning, where.to, { key: firstKeyOf(page, where), repairs: page.setsUpAgents })}
    <div id="rest">${isToldOf ? wholeOf(page, where) : laterOf(page, where)}</div>`
}
