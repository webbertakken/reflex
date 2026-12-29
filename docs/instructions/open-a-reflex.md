# Open a Reflex

How somebody comes to a Reflex of their own, and to its first project.

1. Choose where it runs:

   | Where                                  | For whom                                           | What it keeps                  |
   | -------------------------------------- | -------------------------------------------------- | ------------------------------ |
   | [your own machine](#your-own-machine)  | what you build and run there                       | counts, errors and whole lines |
   | [your network](run-the-image.md)       | several machines of yours, by Docker or on Unraid  | counts, errors and whole lines |
   | [Cloudflare](#your-cloudflare-account) | what others use, such as a site or a tool of yours | counts and errors              |

   You may have more than one: each project is told where its Reflex is.

2. Start it there by the steps below.
3. Open its first page, or ask for it with `npx @webbertakken/reflex show`.
4. Hand the words that it shows to an agent that works in the repository of your first project.
   It goes on by [set up telemetry](set-up-telemetry.md).
5. [Set up agents](set-up-agents.md) once the first problem came.

## Your own machine

It needs git and [mise](https://mise.jdx.dev), or the versions of Node and Yarn that `mise.toml` names.

1. Fetch it, and start it:

   ```bash
   git clone https://github.com/webbertakken/reflex.git
   cd reflex
   mise trust
   mise install
   mise exec -- yarn install
   mise exec -- yarn workspace @reflex/worker start
   ```

2. See that it says `Listening on http://localhost:8787`, and open that address.
   It says "No project yet.", and what to do about that.
3. Let whatever starts your other servers start it as well, for it hears nothing while it does not run.
   A project that tells it something then goes on as if nothing were wrong.

- It answers this machine alone, so it asks for no key.
- The command `reflex` finds it there by itself.
- All that it keeps is in `packages/worker/.cloudflare`, so whoever takes that folder away begins anew.
- To take a newer one, stop it, run `git pull` and `yarn install`, and start it again.
  It brings its tables along by itself.
  An older Reflex refuses those, so copy that folder first when you may want to go back.

## Your Cloudflare account

It is a Worker with two Durable Objects, and needs no database beside it.

1. Fetch it as above, and build it: `mise exec -- yarn workspace @reflex/worker build`.
2. Make its key, and keep that where you keep secrets: `openssl rand -hex 32`.
   It is the key of whoever runs this Reflex, and [reads nothing](../specs/014-accounts/accounts.md).
3. Bring it out, and hand it the key when it asks:

   ```bash
   cd packages/worker
   npx wrangler deploy -c hosted.jsonc
   npx wrangler secret put REFLEX_KEY -c hosted.jsonc
   ```

   The first of them says its address, such as `https://reflex.mona.workers.dev`.
   Until it has a key it opens to nobody.

4. Open an account, and write down both keys of the answer: it tells them once.

   ```bash
   curl --request PUT --header "authorization: Bearer $REFLEX_KEY" https://reflex.mona.workers.dev/mona
   ```

   `makers` is the key for agents and releases, and `sites` the one for sites.

5. Give it its own address as `REFLEX_ADDRESS`, for the links in what it tells whoever listens:
   `npx wrangler secret put REFLEX_ADDRESS -c hosted.jsonc`.
6. Check: `REFLEX_URL=https://reflex.mona.workers.dev REFLEX_KEY=<makers> npx @webbertakken/reflex show`.
   It answers "No project in mona yet.", with the words to hand to an agent.
7. To open its pages in a browser, let people [sign in](../specs/013-signing-in/signing-in.md).
   That takes an app of your own at GitHub, whose callback is the address with `/_/signed-in` behind it.
   Hand over `REFLEX_GITHUB_ID`, `REFLEX_GITHUB_SECRET` and `REFLEX_PEOPLE` as you did the key.

- To take a newer one, run `git pull`, `yarn install`, the build and `wrangler deploy` again.
  What it was told by `secret put` stays.
- All else that it can be told stands in
  [what it is told when it starts](../specs/003-system-architecture/architecture.md#what-it-is-told-when-it-starts).
