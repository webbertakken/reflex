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

## Linked

- A Reflex can read others and show their products beside its own:
  [it tells them nothing](../../adr/0008-a-reflex-reads-others.md).
- What goes out is a question, or this person's choice about a product of the other one.
- The key it uses allows what this person may do there, and no more (default).
- One that does not answer keeps its last facts on the page, with their time.
- An experiment on 26 December 2026 showed 30 days of one product on this machine beside those of a hosted one.
  One request left the machine, and it held no word about its own product.

## No logs

- Reflex keeps errors, tasks and metrics. It is no store for logs (default).
