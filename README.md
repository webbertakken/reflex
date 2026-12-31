<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo/logo-on-dark.svg">
    <img alt="Reflex" src="docs/assets/logo/logo-on-light.svg" width="270">
  </picture>
</h1>

**Your stack flinches. Your agents fix it.**

**Reflex** is an open-source, agent-native telemetry and error-reporting backend built to turn runtime signals into resolved bugs, without the eye-watering observability bill. Designed to stay lean and privacy-first, Reflex distils noisy events into durable metrics, tracks adoption anonymously, and keeps only the error context that actually matters.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/first-page-on-dark.png">
  <img alt="The first page of Reflex. Its headline: City trams is failing, one thing needs you. Below it the one thing to decide: the timetable stays empty after a change of trams, 14 errors in 24 hours, about 1 in 22 runs, and three buttons that say what comes of each: let an agent repair it, only count it, or later. Then three projects, each with its state, how many used it and its last 24 hours: City trams is failing, The harbour is in repair, Ferry line is well." src="docs/assets/readme/first-page-on-light.png">
</picture>

Reflex turns problems into a **structured task queue** that your own AI agents can pick up via webhooks and resolve through a clean CLI, leaving execution entirely under your control. 

Use it **standalone, or embed live views** for telemetry, errors, logs, and agent work straight into your coding harness or personal software, so runtime signals live right where you already build. 

Free and open source forever, with a hosted option when you'd rather just ship.

## Start

1. **[Open a Reflex](docs/instructions/open-a-reflex.md)** on your own machine, on your network by [Docker](docs/instructions/run-the-image.md), or at Cloudflare.
2. **Hand your agent [these steps](docs/instructions/set-up-telemetry.md)** in the repository of your first project. It does the rest.
3. **[Let your agents take the repairs](docs/instructions/set-up-agents.md)** once the first problem came.

> Reflex works, and is young: expect it to change.

## Architecture: Signal in, fix out

Reflex is deliberately boring where it counts and ruthless about what it keeps. No AI agents ever run inside the platform. It acts as a lean control plane bridging failing code and the agents you already control.

![A loop in five steps. On a user's machine your tool fails, and the error is scrubbed. Inside your coding harness Reflex keeps 14 errors as one problem, you press go, and your agent fixes it. Then the fix is out, and the error does not come back.](docs/assets/readme/signal-in-fix-out.svg)

1. **Scrub at the edge:** The CLI/SDK hashes project identity one-way and strips secrets, personal paths, and PII _before_ anything leaves the machine.
2. **Distil, don't hoard:** Raw error reports auto-expire after 30 days. Adoption and health signals roll straight into compact, durable metrics, dodging the classic observability bill.
3. **Queue with one click**: Maintainers promote real crashes into structured tasks inside the Task Queue, from the standalone dashboard or an embedded view.
4. **BYO Agent loop:** Queued work fires a webhook. External agents self-assign, fix the bug on your own infrastructure, and resolve the task via the reflex CLI.
5. **Embed where you work**: Drop live telemetry, error, log, and agent-work views directly into your own harness, internal tools, or personal apps: no extra dashboard tab to babysit.
6. **Lean stack:** Written in modern TypeScript (tsrs) with Rust-based tooling so self-hosting stays fast, predictable, and cheap to run.

![Raw error reports fade as they age and are gone after 30 days. Metrics stay for years: numbers, about nobody.](docs/assets/readme/distil-dont-hoard.svg)

## Our Telemetry Pledge: Bugs, not biographies.

We use anonymous telemetry, opt-out in pipelines and asked first at your terminal, to catch real-world crashes and count how many projects rely on our tools, without ever knowing _who_ you are or _what_ you're building.

- **What we collect:** An anonymous number that many projects share (strictly to count them, never to identify them) plus scrubbed error diagnostics (version, OS/runtime, exit codes, and only words that we or our tools wrote).
- **What never leaves your machine:** Source code, repository names, secrets, environment variables, or personal file paths. Your IP address comes with every message; we drop it before anything is written.
- **Short memory:** Error reports are automatically purged after 30 days. Anything kept longer is distilled into aggregated, non-identifiable metrics.
- **Strict access:** Raw reports are visible only to the maintainers. Never sold, never shared, and never monetised.
- **Bug reports are yours to send:** A report that somebody writes is no telemetry. It is sent whole, as they wrote it, once they press send. The form asks to leave personal information out.
- **One-switch opt-out:** Prefer complete radio silence? Set `REFLEX_TELEMETRY=0` to disable it permanently, or pass `--no-telemetry` for one run. No nag screens, no hard feelings.

## Read on

- [Vision](docs/specs/001-project-vision/vision.md): why Reflex exists, and who it is for.
- [Scope](docs/specs/002-project-scope/scope.md): what it does, and what it never does.
- [Counting](docs/specs/006-counting/counting.md): how it counts projects without knowing which they are.
- [Places](docs/specs/010-places/places.md): what is the same for every product, and what depends on where it runs.
- [Agent-native](docs/specs/004-interface-design/agent-native.md): what a page is for when agents do the repairing.
- [Glossary](GLOSSARY.md): its words, such as project, problem and task.

## Work on it

- Run `mise install`, then `yarn install`.
- `yarn check` runs all that a pull request must pass: format, lint, types and tests.
- A commit checks the first three by itself; the tests run on the pull request.

## Licence

[MIT](LICENSE).
