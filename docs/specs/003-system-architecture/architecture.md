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

## No logs

- Reflex keeps errors, tasks and metrics. It is no store for logs (default).
