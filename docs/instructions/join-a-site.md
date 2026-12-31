# Join a site

How a website comes to tell Reflex something: see what breaks today, choose the words, then connect, then prove it.

1. Open every page of its sitemap in a browser that a program steers, on the live site as well.
   Write down each error in the console and each request that fails.
   Mend none of them: a real one is the first proof that Reflex works there.
2. Find out who catches an error before the window hears of it, in the source of its framework.
   - A boundary of React keeps what breaks while a page is drawn.
   - Docusaurus keeps three kinds to itself: in `@theme/Error`, in `@theme/Loading`, and in one line of its console.
3. Write its vocabulary, as [a site](set-up-telemetry.md#a-site) says: its pages are enough to begin with.
4. List what a visitor can do there, and which decision each count would change.
   Leave out what changes none, and offer the makers the rest to choose from.
5. Choose the steps: a page of its own where the makers wrote it by hand, the folder where a list wrote it.
6. Let the build make the list of pages, so that nobody has to remember it.
   Docusaurus has it in `@generated/routes` for the page, and in the `postBuild` of a plugin for Reflex.
7. Write the site's own sentences, with a blank for each word of somebody else.
8. Ask who stands before the site: `curl -I` shows it, and there may be two.
   Only the last one before the function writes a header that nobody can make up.
   - Vercel writes `x-real-ip`.
     Behind Cloudflare that is an address of Cloudflare, and `cf-connecting-ip` is the visitor's.
     Believe that one only when `x-real-ip` is in [Cloudflare's ranges](https://www.cloudflare.com/ips/).
9. Give the small address one function, at the path that the host gives it, so nothing has to be sent on.
   When another site shows this one in a frame, say `isFramed: true` there.
   Where a proxy changes its path, say as `seenAt` the one that the browser asks for.
   Where a proxy hides who asks, measure how many share one address, and say `mostAMinute`.
   It takes [the key for sites](set-up-telemetry.md#its-keys) from the secrets of its host.
   Without that key a site with many visitors is taken for one stranger, and most of what they tell is refused.
10. Start `tellReflex` before the first page is drawn, in the browser alone, and only with the version of a release.
    Say as `scripts` where the packed files lie when that is not its root, and as `by` whom the site knows as its own.
    A preview and a build at home have none, so nobody counts them.
11. Hand over what step 2 found, and what the site itself catches.
12. Say on its privacy page what is counted, with the switch.
13. Build it as its host does, and call the function out of what that made.
    `vercel build` runs without an account when `.vercel/project.json` is there.
14. Put the built site beside a hosted Reflex on the same machine, and go through it in a browser.
    Tell each event once, break it in each way of step 2, and turn the switch off.
15. Read what Reflex counted, and hold each line against what was done.
16. Hand over the vocabulary with the key for agents and releases, then release.

## Gotchas

- What the vocabulary at Reflex does not have is [left out](../specs/009-sending/messages.md#what-is-left-out), and
  nobody can count it later.
  So make both lists from one source, open every page once in step 14, and look for "Left out" on the page of the project.
- A Worker of the same zone as Reflex, as all of `workers.dev` of one account is, gets a 404 there by the public road.
  Bind Reflex as a service, and give `fetch` to the small address and to `tellReflex`.
- Vercel installs once more for a function, with a Yarn 1 that refuses a repository of a newer one.
  `"functions": { "api/reflex.ts": { "installCommand": "" } }` in `vercel.json` leaves that out.
- The switch has three answers: counted, not counted, and not known.
  Show the last one as a fault with a way to try again, and never as "not counted".
- A function on Vercel is not packed: a file that it imports needs its ending, as in `./address.js`.
- Its servers do not find out by themselves that such a file is a module, though Node at home does.
  So put a `package.json` with `"type": "module"` into `api/`, and keep there what the function imports.
  Try it at home with `node --no-experimental-detect-module`.
- A build that passes does not say that the function runs: ask the small address of the preview itself.
- What a program types before a page has come to life is lost, so wait for that before believing that nothing was told.
- A page that is linked to is loaded ahead, so block its pieces before the page with the link opens.
- A browser that a program steers counts as a test, unless it is started without saying so.
