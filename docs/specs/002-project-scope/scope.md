# Scope

## What it does

- It counts how many repositories use a project, how often it runs, and how many are onboarded and offboarded:
  [counting](../006-counting/counting.md).
- It takes the errors of anything that happens in a project, and gathers those that say the same into one problem:
  [problems](../007-problems/problems.md).
- It holds a queue of tasks that agents assign themselves, do elsewhere and resolve: [tasks](../008-tasks/tasks.md).
- It takes the bugs and ideas that people report in their own words, and brings them the answer:
  [reports](../016-reports/reports.md).
- It keeps what agents and people write about their work, beside what it counted on that day:
  [the daybook](../017-daybook/daybook.md).
- It turns what comes in into metrics, which stay after the errors are gone.
- It keeps what the makers measure of a project, and makes a problem of a budget that is broken:
  [measurements](../015-measurements/measurements.md).
- On somebody's own machine it keeps whole log lines as well:
  [at home](../003-system-architecture/architecture.md#at-home-or-hosted).
- Adding it to a command-line tool is easy.

## What it does not do

- It runs no agents: [the platform runs no agents](../../adr/0001-the-platform-runs-no-agents.md).
- It does not learn which repositories there are:
  [a repository is a shared number](../../adr/0005-a-repository-is-a-shared-number.md).
- It gathers no word of an error that the project or its tools did not write:
  [an error carries known words only](../../adr/0004-an-error-carries-known-words-only.md).
- It measures nothing itself, compares no branches and stops no release:
  [a measurement ends in a problem](../../adr/0015-a-measurement-ends-in-a-problem.md).
- It opens no data by itself: [a person opens the data](../../adr/0003-a-person-opens-the-data.md).
- It keeps no diary of a person: a note is always [about a project](../017-daybook/daybook.md#a-note).
- A hosted one keeps no logs: [whole logs stay at home](../../adr/0011-whole-logs-stay-at-home.md).

## How long it keeps things

- An error is kept for 30 days.
- A log line is kept for 30 days unless whoever runs Reflex says otherwise, and only at home.
- A metric is kept for good (default), and so is a note.

## Technical constraints

- **Performance comes first, everywhere**: at the edge of what current technology allows, so that it costs little and
  every page and command is snappy.
- **It stays cheap as it grows**: neither traffic nor retention may make it expensive.
- **TypeScript at its newest standards**, with tools written in Rust.
- `tsrs` checks the types: the Rust port of the TypeScript 7 compiler, by the makers of oxlint.
- oxlint and oxfmt lint and format; oxlint reads its types through `tsrs` as well.
