# Architecture

## One Worker

- Reflex is one Worker: it takes messages, serves the pages, answers the command-line tool and calls webhooks.
- It runs on Cloudflare, or on any machine with `workerd`:
  [one Worker everywhere](../../adr/0006-one-worker-everywhere.md).
- It is one file: the typefaces and the script of the page lie in it.
- `packages/worker/smoke` proves the second on every change.
  It starts a Reflex in `workerd`, asks it something, and starts it anew.
- A product is there once its makers handed over its [vocabulary](../009-sending/messages.md#the-vocabulary).
  A message for any other is refused and leaves nothing behind, for anybody can think up a name (default).
- Reflex writes down what it refuses and why, and never a word or an address of who sent it.
- When the same happens often within a minute, it writes the first ten times down, then the 100th, the 1,000th and on.
  Those tell how many times it was by then, so nobody can fill the log, and nothing goes unseen (default).

## The rules

- The rules are pure functions in `packages/`, one package for each concept, and none of them knows Cloudflare.
- What is kept of a product is its **ledger**, which asks of its database only what any SQLite can do.
- The Worker is a thin shell around them.

## The page

- `packages/handover` makes the page once, as a model; the text and the HTML are two ways to write that down.
- `packages/page` writes the HTML: whatever is put into it becomes words, so nothing that was sent can be a tag.
- The browser is told to run and show nothing but what comes from this Reflex, and to put it in
  no frame but that of [who is named](../004-interface-design/embedded.md#who-may-frame-it).
- A decision is a form, sent to `/product/number` or `/product/trust`; a program sends the same fields.
- Each product is a page and a text at its own address, such as `/harbour`.
  So is each of its problems, such as `/harbour/51`, and each fact, such as `/harbour/51/errors`.
  A question about it is sent there, and the script of a page shows it in place.
- An agent never decides there: it has [a way in of its own](../008-tasks/tasks.md#the-way-in-for-agents).
- When somebody last looked is in a cookie of their own browser: two moments, and nothing about who they are.
  Reflex reads them from there and keeps nothing of it.
- What a person decided is written down, with the product and without a name.
  Only the log of a hosted Reflex says [by whom](../013-signing-in/signing-in.md#what-changes-something).

## The data

- Every product has a Durable Object of its own, with its own SQLite database (default).
- Who is signed in stands in an object of its own, apart from every product.
- So two products never share a table, and whoever may see one product sees nothing of another.
- A Durable Object does one thing at a time, so a task cannot be taken twice.

### What is kept

- No message is kept: each is added to the counts below, all of it or nothing.

| Kept                     | For each                               | For how long                          |
| ------------------------ | -------------------------------------- | ------------------------------------- |
| runs, by who caused them | version, place and hour                | for good                              |
| events, by who did them  | event and day                          | for good                              |
| visitors                 | word and day                           | for good                              |
| tallies                  | way in and month                       | for good                              |
| errors                   | problem, version and hour              | 30 days, and after that only how many |
| what they ran on         | problem, and platform with its version | until 30 days after the last          |
| where they arose         | problem, and line of the makers' code  | until 30 days after the last          |
| on which pages they came | problem, and page of the site          | until 30 days after the last          |
| source maps, no code     | version and packed file                | until 30 days after its last message  |
| problems and tasks       | with all that was done to them         | for good                              |
| log lines, at home       | line                                   | 30 days                               |
| who is signed in         | browser                                | 30 days, or until they sign out       |

- Runs and errors are kept as totals: how many there had been by the end of an hour.
  So a count over any time is one subtraction, however long that time is.
- A new problem begins an hour of its own: so what ran before its first error can be told from what ran after it.

### When the tables change

- The tables of a product have a number, which stands beside them.
- A Reflex that opens the tables of an older one first makes each change since then, in order: all of them or none.
  It writes down from which number to which they went.
- Nothing that was kept is lost by it, and nobody has to do anything.
- It leaves the tables of a newer Reflex as they are, and says so.
  That product does not answer, and every other one does.
- A change never changes again once it is on `main`, for some tables have had it already.

## A site passes its messages on

- A site has one small address on its own host, which takes what its pages tell.
- It works out the words of a visit, leaves out the IP address, and passes the rest on to Reflex.
- It shows Reflex the key of a site.
  It takes no more from one address than [Reflex does](../009-sending/messages.md#how-much-is-taken).
- So Reflex never sees where a visitor is, and a page talks to nobody but its own site.
- It is one function that runs on any server, called from the site's own code (default):
  [a site](../009-sending/site.md).

## Linked

- A Reflex can read others and show their products beside its own:
  [it tells them nothing](../../adr/0008-a-reflex-reads-others.md).
- What goes out is a question, or this person's choice about a product of the other one.
- The key it uses allows what this person may do there, and no more (default).
- One that does not answer keeps its last facts on the page, with their time.
- An experiment on 26 December 2026 showed 30 days of one product on this machine beside those of a hosted one.
  One request left the machine, and it held no word about its own product.

## What it is told when it starts

| Name                    | What it holds                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| `AT_HOME`               | `yes` on somebody's own machine                                                           |
| `REFLEX_KEY`            | what its makers show to a hosted one                                                      |
| `REFLEX_SITE_KEY`       | what a site shows that [passes messages on](../009-sending/messages.md#how-much-is-taken) |
| `REFLEX_GITHUB_ID`      | the app at GitHub by which [people sign in](../013-signing-in/signing-in.md)              |
| `REFLEX_GITHUB_SECRET`  | the secret of that app                                                                    |
| `REFLEX_PEOPLE`         | the numbers at GitHub of the people who are let in                                        |
| `REFLEX_FRAMED_BY`      | the origins of software that may [show a view](../004-interface-design/embedded.md)       |
| `REFLEX_WEBHOOK`        | the address that is told of [each new task](../008-tasks/tasks.md#whoever-listens)        |
| `REFLEX_WEBHOOK_SECRET` | what that is signed with: `whsec_` and 24 to 64 bytes in base64                           |
| `REFLEX_ADDRESS`        | where people reach this Reflex, for the links in what it tells                            |

- A webhook without its secret or its address tells nothing, and neither does one at home.
  That is written down each time.

## At home, or hosted

- A Reflex on somebody's own machine is **at home**: nothing that it keeps ever leaves that machine.
- It listens on that machine alone, and so asks nobody who they are (default).
  It answers to that machine's own names only, so that no page of a stranger can lead there (default).
- It keeps whole [log lines](../011-logs/logs.md) as well, for 30 days, so that an agent there can read all that a
  product wrote.
- A hosted Reflex refuses them: [whole logs stay at home](../../adr/0011-whole-logs-stay-at-home.md).
- A hosted one opens to its makers' key, and to the people whom they [let in](../013-signing-in/signing-in.md).
  Without either it opens to nobody (default).
- One that is not told that it is at home is hosted, so forgetting to say so opens nothing (default).
- `packages/worker/wrangler.jsonc` is what one at home is made of, and `hosted.jsonc` beside it one at Cloudflare.
- At Cloudflare the log holds what Reflex writes down, and no line of Cloudflare's own about each request.
  That would hold the IP address of who sent it.
  It adds to each of those lines which address of Reflex was asked for, and nothing of who asked.
