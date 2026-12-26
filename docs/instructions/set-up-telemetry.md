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

- There is no package for it yet: it sends [a message](../specs/009-sending/messages.md) by itself.

1. Ask first at a terminal, as [sending](../specs/009-sending/sending.md) says, and keep to its switch.
2. Send one message at the end of a run: `POST` to the address of the product at Reflex, with the place `machine`.
3. Work out the [shared number](../specs/006-counting/counting.md) of the project on the machine itself.
4. Check: run it with the switch off, and see that nothing is sent.
   Then run it with Reflex away, and see that it does not wait.

## A server

- There is no package for it yet either: it sends messages with the place `server`.

1. Add up its requests, its events and its errors, and send them together, such as once a minute.
2. Check: stop Reflex, and see that the server answers as before.
