# @webbertakken/reflex

How a project tells [Reflex](https://github.com/webbertakken/reflex) what is used of it and what goes wrong there,
without telling who uses it.

```sh
npm install @webbertakken/reflex
```

It needs no other package, and has a door for each part of a project:

| Import                        | For                                      | Runs in                                  |
| ----------------------------- | ---------------------------------------- | ---------------------------------------- |
| `@webbertakken/reflex/page`   | the pages of a site                      | a browser                                |
| `@webbertakken/reflex/site`   | the one address that those pages talk to | any server with `Request` and `Response` |
| `@webbertakken/reflex/tool`   | a command-line tool                      | Node and Bun                             |
| `@webbertakken/reflex/server` | a server                                 | Node and Bun                             |
| `@webbertakken/reflex/worker` | a Worker and its Durable Objects         | Cloudflare Workers                       |

The command `reflex` hands over what a project may tell, and lets an agent take a repair from the queue.

## A tool, for example

```ts
import { tellReflex, ToolVocabulary } from '@webbertakken/reflex/tool'

const vocabulary = ToolVocabulary.of({ commands: ['build', 'remote add'] })

await tellReflex({ reflex: 'https://reflex.example/mona/harbour', version: '1.4.0', vocabulary })
```

- That counts its runs and the repositories that use it, and tells which known error ended a run.
- It asks at a terminal, once, and says in the log of a pipeline what it does.
- `REFLEX_TELEMETRY=print` shows all that would be sent, and `REFLEX_TELEMETRY=0` turns it off.
- No path, no name and no word of a user is ever sent.

You need a Reflex to tell it to: it runs on your own machine or in your own Cloudflare account.
[Open a Reflex](https://github.com/webbertakken/reflex/blob/main/docs/instructions/open-a-reflex.md) says how, in a few
commands.

## Read on

- [Set up telemetry](https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-telemetry.md):
  the steps for a site, a tool and a server, written for an agent.
- [Set up agents](https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-agents.md):
  how your own agents come to do the repairs, and [how one does a task](https://github.com/webbertakken/reflex/blob/main/docs/instructions/do-a-task.md).
- [What a tool tells](https://github.com/webbertakken/reflex/blob/main/docs/specs/009-sending/tool.md),
  [what a site tells](https://github.com/webbertakken/reflex/blob/main/docs/specs/009-sending/site.md) and
  [what a server tells](https://github.com/webbertakken/reflex/blob/main/docs/specs/009-sending/server.md).
- [The command](https://github.com/webbertakken/reflex/blob/main/docs/specs/012-command-line/commands.md).

MIT licensed. The parts of [Valibot](https://valibot.dev) that are packed into it have the same licence.
