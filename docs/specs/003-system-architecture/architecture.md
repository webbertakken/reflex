# Architecture

## One Worker

- Reflex is one Worker: it takes messages, serves the pages, answers the command-line tool and calls webhooks.
- It runs on Cloudflare, or on any machine with `workerd`:
  [one Worker everywhere](../../adr/0006-one-worker-everywhere.md).
- An experiment on 26 December 2026 proved the second: counts stayed on disk, and of two agents that asked for one task
  only the first got it.

## The rules

- The rules are pure functions in `packages/`, one package for each concept, and none of them knows Cloudflare.
- The Worker is a thin shell around them.

## The data

- Every product has a Durable Object of its own, with its own SQLite database (default).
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
| problems and tasks       | with all that was done to them         | for good                              |
| log lines, at home       | line                                   | 30 days                               |

- Runs and errors are kept as totals: how many there had been by the end of an hour.
  So a count over any time is one subtraction, however long that time is.
- A new problem begins an hour of its own: so what ran before its first error can be told from what ran after it.

## A site passes its messages on

- A site has one small address on its own host, which takes what its pages tell.
- It works out the words of a visit, leaves out the IP address, and passes the rest on to Reflex.
- So Reflex never sees where a visitor is, and a page talks to nobody but its own site.
- It is one function that runs on any server, called from the site's own code (default).

## Linked

- A Reflex can read others and show their products beside its own:
  [it tells them nothing](../../adr/0008-a-reflex-reads-others.md).
- What goes out is a question, or this person's choice about a product of the other one.
- The key it uses allows what this person may do there, and no more (default).
- One that does not answer keeps its last facts on the page, with their time.
- An experiment on 26 December 2026 showed 30 days of one product on this machine beside those of a hosted one.
  One request left the machine, and it held no word about its own product.

## At home, or hosted

- A Reflex on somebody's own machine is **at home**: nothing that it keeps ever leaves that machine.
- It listens on that machine alone, and so asks nobody who they are (default).
- It keeps whole [log lines](../011-logs/logs.md) as well, for 30 days, so that an agent there can read all that a
  product wrote.
- A hosted Reflex refuses them: [whole logs stay at home](../../adr/0011-whole-logs-stay-at-home.md).
- One that is not told that it is at home is hosted, so forgetting to say so opens nothing (default).
