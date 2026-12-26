# Reflex

**Your stack flinches. Your agents fix it.**

> Reflex is being built, in the open. There is nothing to install yet.

**Reflex** is an open-source, agent-native telemetry and error-reporting backend built to turn runtime signals into resolved bugs, without the eye-watering observability bill. Designed to stay lean and privacy-first, Reflex distils noisy events into durable metrics, tracks adoption anonymously, and keeps only the error context that actually matters. When something breaks, you don't just stare at a dashboard and sigh: Reflex turns issues into a structured actions queue that your own AI agents can pick up via webhooks and resolve through a clean CLI, leaving execution entirely under your control. Free and open source forever, with a hosted option when you'd rather just ship.

## Architecture: Signal in, fix out

Reflex is deliberately boring where it counts and ruthless about what it keeps. No AI agents ever run inside the platform. It acts as a lean control plane bridging failing code and the agents you already control.

1. **Scrub at the edge:** The CLI/SDK hashes project identity one-way and strips secrets, personal paths, and PII _before_ anything leaves the machine.
2. **Distil, don't hoard:** Raw error reports auto-expire after 30 days. Adoption and health signals roll straight into compact, durable metrics, dodging the classic observability bill.
3. **Queue from the UI:** Maintainers promote real crashes into structured work items inside the **Actions Queue** with one click.
4. **BYO Agent loop:** Queued work fires a webhook. External agents self-assign, fix the bug on your own infrastructure, and resolve the item via the reflex CLI.
5. **Lean stack:** Written in modern TypeScript (tsrs) with Rust-based tooling so self-hosting stays fast, predictable, and cheap to run.

## Read on

- [Vision](docs/specs/001-project-vision/vision.md): why Reflex exists, and who it is for.
- [Scope](docs/specs/002-project-scope/scope.md): what it does, and what it never does.
- [Counting](docs/specs/006-counting/counting.md): how it counts projects without knowing which they are.
- [Glossary](GLOSSARY.md): its words, such as project, problem and task.

## Work on it

- Run `mise install`, then `yarn install`.
- `yarn check` runs all that a pull request must pass: format, lint, types and tests.

## Licence

[MIT](LICENSE).
