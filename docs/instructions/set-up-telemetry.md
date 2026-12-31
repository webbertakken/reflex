# Set up telemetry

How an agent gives a project what Reflex can count.
First comes all that needs no setup, then what its makers choose.

1. Find out in which [places](../specs/010-places/places.md) the project runs:
   a browser, somebody's machine or a server.
   A project may run in several; do these steps for each.
2. Look up what it counts today, and what its privacy page promises.
   Reflex keeps to a promise that is stricter than its own.
3. Install [the package](../specs/009-sending/package.md), one for whatever the project is:
   `npm install @webbertakken/reflex`.
4. Set up what needs no choice: [a site](#a-site), [a tool](#a-tool) or [a server](#a-server).
5. Offer the makers the rest as one question, with [the table](#what-can-be-counted) made about their own project.
   Name real pages, buttons and errors of theirs in it, and what each count would let them decide.
   Leave out what changes no decision.
6. Set up what they chose, one kind after the other, and do the check of each before the next.
7. Say to their users what is counted, and where they turn it off.
8. Put each [key](#its-keys) where it belongs.
9. Hand over the vocabulary with `reflex vocabulary <project> <file>`, and only then release the version that speaks it.
10. Say what people call the project, and hand over its logo: `reflex face <project> <name> <picture>`.
    It is an SVG or a PNG of at most 8 KB, and it shows wherever a page of Reflex names the project.

## Its keys

- Whoever is in the account finds both on its page, such as `https://reflex.example/mona`, where a key is shown once.
  A Reflex at home needs none.

| What                         | Who needs it                                   | Where it goes                                  |
| ---------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| the address of the project   | whatever tells something                       | into the code, for it is no secret             |
| the key for agents, releases | the release, and an agent that reads the queue | `REFLEX_KEY` among the secrets of the pipeline |
| the key for sites            | the small address of a site                    | among the secrets of its host, passed as `key` |

- The command reads `REFLEX_KEY`, and in `REFLEX_URL` the address of Reflex without the project.
- No key goes into a page, a tool that others install, or a file of the repository.
- Ask for a key when its step comes, and never write it in an answer.

## What can be counted

| Kind                     | Answers                                     | Setup                            |
| ------------------------ | ------------------------------------------- | -------------------------------- |
| visits and visitors      | do people come back                         | none                             |
| pages and parts          | what do they look at                        | the list of pages                |
| errors nothing caught    | what breaks, for how many, in which browser | none                             |
| errors that it caught    | what a framework or the project hides       | one call where it is caught      |
| its own sentences        | which of its own errors it was              | a line for each sentence         |
| events                   | do they do what it was made for             | a line and a call for each event |
| lines of the source code | where in the code it broke                  | source maps, once in its release |
| repositories             | how many use a tool, and who stops          | a shared number in each run      |

- All of it is anonymous: no kind needs a name, a number of a person or an address, so none may be added.
- A maker leaves out a kind by not setting it up; for a site there are two that work until they are turned off:
  - `users: 'visits'` counts visits and no visitors, and sets no cookie.
  - Without `pages` no page and no part is counted.
- A project whose use alone tells something about a person, such as a medical practice, turns both off.

## A site

1. Write one file, `vocabulary.ts`, that imports nothing but that package:

   ```ts
   import { SiteVocabulary } from '@webbertakken/reflex/page'

   export const vocabulary = SiteVocabulary.of({ pages: ['/', '/news', '/orders/[order]'] })
   ```

2. List the pages from what the site knows itself, and never by hand where a list exists:

   | Site       | Where its pages stand                                            |
   | ---------- | ---------------------------------------------------------------- |
   | any        | `sitemap.xml` of the built site                                  |
   | Next.js    | the folders of `app` or `pages`; `[slug]` is a blank already     |
   | SvelteKit  | the folders of `src/routes`; `[slug]` is a blank already         |
   | Docusaurus | `sitemap.xml`, or `routes` in the `allContentLoaded` of a plugin |
   | an app     | the paths of its router, with `:order` written as `[order]`      |

   A word that a visitor typed or that names somebody is a blank, always.

3. Add a test that fails when a page exists and is not listed.
   An app that writes its pages behind a `#` gives `at` as well, such as `() => location.hash.slice(1)`.
   It calls `seen` for each page that it shows, for an older browser does not tell of one.
4. Give the site its small address and call `tellReflex`, by the steps of [join a site](join-a-site.md).
5. Check: open two pages of it, and see `visit page` with both in the request to the small address.

## An event

1. Take one that the makers chose, and write it as three words: a category, an action and a type.
   The type is from a closed list, never what somebody typed.
2. Add it: `SiteVocabulary.of({ pages, events: { ticket: { buy: ['day', 'month'] } } })`.
3. Call `event('ticket', 'buy', 'day')` where it is done, and not where the button for it is pressed.
4. Check: do it twice in one tab, and see it told once.
5. Give it [a name and a sentence](../specs/006-counting/names.md), and say whether more of it is good.
   Hand those over with `reflex names <project> <file>`, after the vocabulary, and see that none is without a name.

## An error that was caught

1. Search for each `catch`, each boundary of React and each place that shows an error to somebody.
2. Call `error(thrown)` there, beside what it does already.
3. Write the project's own sentences with a blank for each word of somebody else, as in `can't load [file]`.
   Say whose it is: `project` makes a problem and work for an agent, `user` is only counted.
4. Check: cause one with a word of your own in it, and see that this word is not in the request.

## Lines of the source code

1. Let the release make source maps, without naming them in the scripts.
   When a map is not called after its script, as with Turbopack, the script has to name it until step 2 is done.
2. Before it goes live, run `reflex maps <project> <version> <folder>`, with the version that the pages tell.
3. Take the maps out of what is served.
   A line that still names one harms nobody.
4. Check: cause an error, and see a line of the source on the page of its problem.

## A tool

1. Write one file, `vocabulary.ts`, with the commands from where the tool itself lists them:

   ```ts
   import { ToolVocabulary } from '@webbertakken/reflex/tool'

   export const vocabulary = ToolVocabulary.of({ commands: ['build', 'remote add'] })
   ```

2. Add a test that fails when a command exists and is not listed.
3. Call it once, before the tool does anything else:

   ```ts
   import { tellReflex } from '@webbertakken/reflex/tool'
   import { vocabulary } from './vocabulary.ts'

   const reflex = await tellReflex({
     reflex: 'https://reflex.example/mona/harbour',
     version: isReleased ? version : null,
     vocabulary,
     about: 'https://harbour.example/telemetry',
   })
   ```

4. Let the tool's own parser take `--no-telemetry`, or it refuses that word before anybody hears it.
5. Give it a command that is the switch, which calls `reflex.turn('on')` or `reflex.turn('off')`.
   That run, and each whose output a script reads, passes `asks: false`.
6. Call `reflex.error(thrown)` where the tool catches an error to say it in its own way.
   A tool that catches all of them at the top has one such place.
7. Call `await reflex.folder(path)` when the tool runs on a part of a repository, such as one package of many.
8. Check: run it with `REFLEX_TELEMETRY=print`, and read what would be sent.
   There may be no word of yours in it, no path and no name of the repository.
9. Check: run it with `REFLEX_TELEMETRY=0`, and with an address where nobody answers.
   It has to end as fast and with the same exit code.

## A program in Rust

For [a daemon or a tray application](../specs/009-sending/program.md) on somebody's own machine.

1. Write the vocabulary as one file, `reflex-vocabulary.json`, with the step `run`.
2. Search for each `error!`. List its step, and its sentence with a blank for each word that is filled in.
   Add a test that fails when an `error!` exists and is not listed.
3. Call `Reflex::start` at the start, `hear_panics` after it, and add its `layer` to the subscriber.
   Give it the address, posted to by the HTTP client that the program has already.
4. Call `ran` wherever it has done what it was asked for, well or badly, or no repair is ever proven.
5. Ask its owner once in its own window, and keep the answer in its settings, where it can be changed.
   Say there what is sent, and what is not.
   Until there is an answer, pass `None`; once there is one, call `turn` in each process of it.
6. Call `end` before each `process::exit`.
7. Check: run it with `REFLEX_TELEMETRY=print`, cause an error with a word of your own in it, and see that word nowhere.

## A server

1. Write its vocabulary with the routes from its router:

   ```ts
   import { ServerVocabulary } from '@webbertakken/reflex/server'

   export const vocabulary = ServerVocabulary.of({ routes: ['/orders', '/orders/[order]'] })
   ```

   With pages of the same project, give it their vocabulary as `beside`, and hand over only the one that comes out.

2. Call `tellReflex` once from `@webbertakken/reflex/server`, before the server listens, with that and its version.
3. Call `reflex.error(thrown)` in the one place where its framework hands over an error.
   Without that call, an answer of 500 is told as an unknown error in its route.
   For an error of another process, say its own version: `reflex.error(thrown, '/', { version })`.
   When that process may not send, it hands over `sentenceIn(thrown, vocabulary)` in the place of the error.
4. In Bun, or with HTTP/2, call `reflex.answered(path, status)` after each answer.
   Where it does jobs that no request asks for, call `reflex.by('pipeline').ran()` after each, or no repair there is
   ever proven. A plugin that is read anew, or another process, says its own version: `ran({ version })`.
5. Check: cause an error in a route with a word of your own in the path, and run it with `REFLEX_TELEMETRY=print`.
   The route has to be there within a second, and your word nowhere.
   Events and requests come once a minute.
6. Give it a setting that is the switch, where it has settings, and call `reflex.turn('off')` as somebody turns it.
   It counts until the process ends, so call it at the start as well.
7. Call `await reflex.end()` last where it hears the signal to stop, right before it ends.
   Where it hears none, a container that stops takes the last minute along.
8. When it runs from its TypeScript, say the folder of the repository as `folder`, and the key of the sites as `key`.
   Then each error names its line.
9. Check: stop Reflex, and see that the server answers as before, with a line in its log.

## A Worker

1. Write its vocabulary as that of [a server](#a-server), with `ServerVocabulary` from `@webbertakken/reflex/worker`.
2. Call `tellReflex` once, at the top of a module of its own that everything else imports:

   ```ts
   import { tellReflex } from '@webbertakken/reflex/worker'
   import { env, waitUntil } from 'cloudflare:workers'
   import { vocabulary } from './vocabulary.ts'

   export const reflex = tellReflex({
     reflex: 'https://reflex.example/mona/harbour',
     key: env.REFLEX_SITE_KEY,
     version: env.VERSION ?? null,
     vocabulary,
     waitUntil,
   })
   ```

3. Call `reflex.error(thrown, path)` where a request, a cron and a Durable Object catch what nobody else did.
4. Call `reflex.answered(path, status, isTold)` after each answer, and `reflex.by('pipeline').ran()` after each cron,
   or no repair is ever proven.
5. Run `reflex maps` for its packed folder as well, with the version that it tells.
6. Check: cause an error with a word of your own, and wait five seconds.
   The line of the source is on the page of its problem, and your word is nowhere.
