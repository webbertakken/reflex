# Set up telemetry

How an agent gives a project what Reflex can count.
First comes all that needs no setup, then what its makers choose.

1. Find out in which [places](../specs/010-places/places.md) the product runs:
   a browser, somebody's machine or a server.
   A product may run in several; do these steps for each.
2. Look up what it counts today, and what its privacy page promises.
   Reflex keeps to a promise that is stricter than its own.
3. Set up what needs no choice: [a site](#a-site), [a tool](#a-tool) or [a server](#a-server).
4. Offer the makers the rest as one question, with [the table](#what-can-be-counted) made about their own product.
   Name real pages, buttons and errors of theirs in it, and what each count would let them decide.
   Leave out what changes no decision.
5. Set up what they chose, one kind after the other, and do the check of each before the next.
6. Say to their users what is counted, and where they turn it off.
7. Hand over the vocabulary with `reflex vocabulary <product> <file>`, and only then release the version that speaks it.

## What can be counted

| Kind                     | Answers                                     | Setup                            |
| ------------------------ | ------------------------------------------- | -------------------------------- |
| visits and visitors      | do people come back                         | none                             |
| pages and parts          | what do they look at                        | the list of pages                |
| errors nothing caught    | what breaks, for how many, in which browser | none                             |
| errors that it caught    | what a framework or the product hides       | one call where it is caught      |
| its own sentences        | which of its own errors it was              | a line for each sentence         |
| events                   | do they do what it was made for             | a line and a call for each event |
| lines of the source code | where in the code it broke                  | source maps, once in its release |
| projects                 | how many use a tool, and who stops          | a shared number in each run      |

- All of it is anonymous: no kind needs a name, a number of a person or an address, so none may be added.
- A maker leaves out a kind by not setting it up; for a site there are two that work until they are turned off:
  - `users: 'visits'` counts visits and no visitors, and sets no cookie.
  - Without `pages` no page and no part is counted.
- A product whose use alone tells something about a person, such as a medical practice, turns both off.

## A site

1. Build the package with `yarn workspace @reflex/site build`, and install the folder that it makes.
   It is not on npm yet.
2. Write one file, `vocabulary.ts`, that imports nothing but that package:

   ```ts
   import { SiteVocabulary } from 'reflex-site/page'

   export const vocabulary = SiteVocabulary.of({ pages: ['/', '/news', '/orders/[order]'] })
   ```

3. List the pages from what the site knows itself, and never by hand where a list exists:

   | Site       | Where its pages stand                                            |
   | ---------- | ---------------------------------------------------------------- |
   | any        | `sitemap.xml` of the built site                                  |
   | Next.js    | the folders of `app` or `pages`; `[slug]` is a blank already     |
   | SvelteKit  | the folders of `src/routes`; `[slug]` is a blank already         |
   | Docusaurus | `sitemap.xml`, or `routes` in the `allContentLoaded` of a plugin |
   | an app     | the paths of its router, with `:order` written as `[order]`      |

   A word that a visitor typed or that names somebody is a blank, always.

4. Add a test that fails when a page exists and is not listed.
5. Give the site its small address and call `tellReflex`, by the steps of [join a site](join-a-site.md).
6. Check: open two pages of it, and see `visit page` with both in the request to the small address.

## An event

1. Take one that the makers chose, and write it as three words: a category, an action and a type.
   The type is from a closed list, never what somebody typed.
2. Add it: `SiteVocabulary.of({ pages, events: { ticket: { buy: ['day', 'month'] } } })`.
3. Call `event('ticket', 'buy', 'day')` where it is done, and not where the button for it is pressed.
4. Check: do it twice in one tab, and see it told once.

## An error that was caught

1. Search for each `catch`, each boundary of React and each place that shows an error to somebody.
2. Call `error(thrown)` there, beside what it does already.
3. Write the product's own sentences with a blank for each word of somebody else, as in `can't load [file]`.
   Say whose it is: `product` makes a problem and work for an agent, `user` is only counted.
4. Check: cause one with a word of your own in it, and see that this word is not in the request.

## Lines of the source code

1. Let the release make source maps, without naming them in the scripts.
2. Before it goes live, run `reflex maps <product> <version> <folder>`, with the version that the pages tell.
3. Take the maps out of what is served.
4. Check: cause an error, and see a line of the source on the page of its problem.

## A tool

1. Build the package with `yarn workspace @reflex/program build`, and install the folder that it makes.
   It is not on npm yet.
2. Write one file, `vocabulary.ts`, with the commands from where the tool itself lists them:

   ```ts
   import { ToolVocabulary } from 'reflex-program/tool'

   export const vocabulary = ToolVocabulary.of({ commands: ['build', 'remote add'] })
   ```

3. Add a test that fails when a command exists and is not listed.
4. Call it once, before the tool does anything else:

   ```ts
   import { tellReflex } from 'reflex-program/tool'
   import { vocabulary } from './vocabulary.ts'

   const reflex = await tellReflex({
     reflex: 'https://reflex.example/harbour',
     version: isReleased ? version : null,
     vocabulary,
     about: 'https://harbour.example/telemetry',
   })
   ```

5. Let the tool's own parser take `--no-telemetry`, or it refuses that word before anybody hears it.
6. Give it a command that is the switch, which calls `reflex.turn('on')` or `reflex.turn('off')`.
   That run, and each whose output a script reads, passes `asks: false`.
7. Call `reflex.error(thrown)` where the tool catches an error to say it in its own way.
   A tool that catches all of them at the top has one such place.
8. Call `await reflex.folder(path)` when the tool runs on a part of a repository, such as one package of many.
9. Check: run it with `REFLEX_TELEMETRY=print`, and read what would be sent.
   There may be no word of yours in it, no path and no name of the repository.
10. Check: run it with `REFLEX_TELEMETRY=0`, and with an address where nobody answers.
    It has to end as fast and with the same exit code.

## A server

1. Install the same package as [a tool](#a-tool), and write its vocabulary with the routes from its router:

   ```ts
   import { ServerVocabulary } from 'reflex-program/server'

   export const vocabulary = ServerVocabulary.of({ routes: ['/orders', '/orders/[order]'] })
   ```

   With pages of the same product, give it their vocabulary as `beside`, and hand over only the one that comes out.

2. Call `tellReflex` once from `reflex-program/server`, before the server listens, with that and its version.
3. Call `reflex.error(thrown)` in the one place where its framework hands over an error.
   Without that call, an answer of 500 is told as an unknown error in its route.
4. In Bun, or with HTTP/2, call `reflex.answered(path, status)` after each answer.
5. Check: cause an error in a route with a word of your own in the path, and run it with `REFLEX_TELEMETRY=print`.
   The route has to be there within a second, and your word nowhere.
6. Check: stop Reflex, and see that the server answers as before, with a line in its log.
7. Leave a function that lives for one request alone, such as a Worker: this package is not for it yet.
