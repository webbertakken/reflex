import type { AnswerShown, Choice, ReportPage, ReportStanding } from '@reflex/handover'
import { formsOf, saidOf, type Forms } from './choices.ts'
import { emblemOf, Look } from './emblem.ts'
import { html, type Html } from './html.ts'
import { iconOf, type Icon } from './icons.ts'
import { pictureOf, wroteOf } from './report-card.ts'
import { Sentence } from './sentence.ts'
import { starsOf } from './stars.ts'
import { storyOf } from './story.ts'

const LOOKS: Readonly<Record<ReportStanding, Look>> = {
  received: Look.asks('go'),
  wished: Look.asks('go'),
  asking: Look.asks('question'),
  back: Look.asks('back'),
  waiting: Look.calm('hollow', 'hourglass'),
  'in hand': Look.calm('hollow', 'spanner'),
  joined: Look.calm('hollow', 'join'),
  left: Look.calm('solid', 'few'),
  'not out': Look.calm('hollow', 'hourglass'),
  answered: Look.calm('hollow', 'words'),
  declined: Look.calm('solid', 'words'),
  settled: Look.well,
}

/** So much stands beside what can be chosen, and what is longer opens. */
const AT_ONCE = 420

const wordsOf = (words: string): Html =>
  words.length <= AT_ONCE
    ? html`<p class="wrote">${words}</p>`
    : html`<details class="wrote">
        <summary><span>${words.slice(0, AT_ONCE)}…</span> <b>All of it</b></summary>
        <p>${words}</p>
      </details>`

/** Whoever answers writes as one person to another. Without a script it is a form as any other. */
const answeringOf = (
  { name, answering }: ReportPage,
  { newest, mostPoints }: NonNullable<ReportPage['answering']>,
  to: string,
): Html =>
  html`<details class="answering">
    <summary class="choice">
      ${answering?.isFirst ? 'Answer it yourself' : `Say more to ${name}`}
    </summary>
    <div class="choices">
      <form method="post" action="${to}">
        <label for="answer">What ${name} reads</label>
        <textarea id="answer" name="words" rows="4" maxlength="2000" required></textarea>
        <div class="with">
          <p>
            <label for="version">The version that has it</label
            ><input
              id="version"
              name="version"
              value="${newest ?? ''}"
              autocomplete="off"
              spellcheck="false"
              required
            />
          </p>
          <p>
            <label for="points">What it earns</label
            ><select id="points" name="points">
              ${Array.from({ length: mostPoints }, (_, nth) => nth + 1).map(
                (points) =>
                  html`<option value="${points}">
                    ${points} ${points === 1 ? 'point' : 'points'}
                  </option>`,
              )}
            </select>
          </p>
        </div>
        <p class="when">${name} can read it once that version came out.</p>
        <button class="choice first" name="does" value="answer">Send the answer</button>
        <button class="choice" name="does" value="decline" formnovalidate>
          It will not be done
        </button>
      </form>
    </div>
  </details>`

const rowOf = (does: Html | null, { brings }: Pick<Choice, 'brings'>): Html =>
  html`<li>${does} ${brings !== undefined && html`<p>${brings}</p>`}</li>`

/** For whoever knows better than its errors what it goes with. */
const joiningOf = (to: string): Html =>
  html`<li>
    <details class="joining">
      <summary class="choice">It is the same as…</summary>
      <div class="choices">
        <form method="post" action="${to}">
          <label for="to">A problem by its number, or a report as in reports/12</label>
          <input id="to" name="to" autocomplete="off" spellcheck="false" required />
          <p class="when">
            <label
              ><input type="checkbox" name="new" /> It told something new, and earns a point for
              that</label
            >
          </p>
          <button class="choice first" name="does" value="join">Join it</button>
        </form>
      </div>
    </details>
    <p>One answer then goes to everybody who wrote it.</p>
  </li>`

/** What can be done, each beside what comes of it, with the answer in its place among them. */
const doesOf = (page: ReportPage, how: Forms): Html | false => {
  const { choices, answering, canJoin } = page
  const form = answering && answeringOf(page, answering, how.to)
  const isAmong = choices.some(({ at }) => at !== undefined)
  if (choices.length === 0 && form === null) return false
  return html`<ul class="does">
    ${choices.map((choice, nth) =>
      choice.at === undefined
        ? rowOf(formsOf([choice], { ...how, first: nth === 0 ? how.first : '' }), choice)
        : rowOf(form, choice),
    )}
    ${!isAmong && form !== null && rowOf(form, {})} ${canJoin && joiningOf(how.to)}
  </ul>`
}

const stateOf = (page: ReportPage): Html => {
  const { project, number, standing, word, title, from, words, says, said, withoutYou, goesWith } =
    page
  const look = LOOKS[standing]
  const to = `/${project}/reports/${number}`
  return html`<div class="state ${look.ground}">
    ${emblemOf(look)}
    <p class="word">${word}</p>
    <h1><q>${title}</q></h1>
    <p class="from">${from}</p>
    ${words !== null && wordsOf(words)}
    ${goesWith && html`<p>It goes with <a href="${goesWith.at}">${goesWith.says}</a>.</p>`}
    ${says && html`<p>${Sentence.plain(says)}</p>`} ${said && html`<p>${saidOf(said)}</p>`}
    ${withoutYou && html`<p><b>Without you:</b> ${Sentence.plain(withoutYou)}</p>`}
    ${doesOf(page, { to, first: look.ground === 'asks' ? 'first' : '', next: '' })}
  </div>`
}

const section = (id: string, icon: Icon, name: string, within: Html): Html =>
  html`<section aria-labelledby="${id}">
    <h2 id="${id}">${iconOf(icon)}${name}</h2>
    ${within}
  </section>`

const answerOf = ({ words, says, picture, stars }: AnswerShown): Html =>
  html`<li>
    <p class="told-them"><q>${words}</q></p>
    <p class="faint">${Sentence.plain(says)}</p>
    ${picture && pictureOf(picture)}
    ${stars && html`<p class="gave">${starsOf(stars.given)} ${stars.said && saidOf(stars.said)}</p>`}
  </li>`

/** A report on a page of its own: docs/specs/016-reports/reports.md, "Its page". */
export const reportOf = (page: ReportPage): Html => {
  const { name, standing, answers, picture, along, errors, done, points, others } = page
  const hasNothing =
    [answers, others, along, errors, done].every((its) => its.length === 0) && !picture
  return html`<article class="problem report" data-state="${standing}">
    ${stateOf(page)}
    <div class="told">
      ${
        answers.length > 0 &&
        section(
          'answers',
          'words',
          `What ${name} was told`,
          html`<ol class="answers">
              ${answers.map(answerOf)}
            </ol>
            ${points > 0 && html`<p class="earned">It earned ${name} ${points} ${points === 1 ? 'point' : 'points'}.</p>`}`,
        )
      }
      ${
        others.length > 0 &&
        section(
          'others',
          'person',
          'Who wrote the same',
          html`${wroteOf(page.project, others)}
            <p class="quiet">They read the same answer.</p>`,
        )
      }
      ${picture && section('picture', 'browser', picture.says, pictureOf(picture))}
      ${
        along.length > 0 &&
        section(
          'along',
          'lines',
          'What came along',
          html`<dl class="along">
            ${along.map(
              ({ name: of, value }) =>
                html`<div>
                  <dt>${of}</dt>
                  <dd>${value}</dd>
                </div>`,
            )}
          </dl>`,
        )
      }
      ${
        errors.length > 0 &&
        section(
          'errors',
          'problem',
          'The last errors of the page',
          html`<ul class="its-errors">
            ${errors.map(({ at, said }) => html`<li><span class="faint">${at}</span><code>${said}</code></li>`)}
          </ul>`,
        )
      }
      ${done.length > 0 && section('done', 'done', 'What was done', storyOf(done))}
      ${hasNothing && html`<p class="quiet">${name} sent these words, and nothing else came along.</p>`}
    </div>
  </article>`
}
