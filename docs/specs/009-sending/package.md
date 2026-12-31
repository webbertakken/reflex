# The package

What the makers of a project install, whatever that project is: `@webbertakken/reflex`.

- There is one package, for [a site](site.md), [a tool](tool.md) and [a server](server.md) alike.
  It brings [the command `reflex`](../012-command-line/commands.md) as well, with the steps that this hands to an agent.
- `packages/reflex` holds it, and `yarn workspace @webbertakken/reflex build` makes it as one folder.
- A version comes to npm by [a tag](../../instructions/release-the-package.md), and no token of npm is kept for it.
- It needs Node 22.1 or later.
  The command reads a vocabulary in TypeScript from Node 22.18 on.
- Every change is tried on Linux, Windows and macOS, in a repository that has nothing but the package.

- A program in Rust has [a crate](program.md) of its own.

## Its doors

| Door      | For                         | Runs in                                        |
| --------- | --------------------------- | ---------------------------------------------- |
| `/page`   | the pages of a site         | a browser                                      |
| `/site`   | the small address of a site | any server that knows `Request` and `Response` |
| `/tool`   | a command-line tool         | Node and Bun                                   |
| `/server` | a server                    | Node and Bun                                   |
| `/worker` | a Worker at Cloudflare      | a request, a cron and a Durable Object         |

- Nothing can be imported from the package itself, only from one of its doors.
  esbuild refuses a page that comes in by the same door as a tool, for that door needs Node.
- What `/page`, `/site` and `/worker` bring has no word of Node in it, so every bundler takes them.
- Each door is one file, with its types in one file beside it.
  A tool so reads no more than it needs as it starts.
- The package says that it has no side effects, so a bundler leaves out what a project does not use.

## What it may cost

- It needs no other package.
  What it uses of `valibot` is packed into it, with the licence of that beside its own.
- A tool starts some 6 ms later with it than an empty program does, and a change may not make that more.
  `packages/worker/smoke/package.test.ts` keeps what a page gets small and free of Node.
