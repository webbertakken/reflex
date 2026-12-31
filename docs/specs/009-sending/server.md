# A server

How a server of the makers tells Reflex what it answers and what goes wrong there, with one call.

- It comes in by `/server` of [the package](package.md), in Node and in Bun.
  [A Worker](#a-worker) comes in by `/worker`.

## What needs no words

| What                         | How                                                               |
| ---------------------------- | ----------------------------------------------------------------- |
| requests                     | how many it answered                                              |
| errors that nothing caught   | their route, and the system and the runtime that it ran on        |
| jobs                         | nothing, until the makers call [`ran`](#jobs)                     |
| answers of 500 and above     | an unknown error in that route, unless the server handed one over |
| the sentences of most errors | what JavaScript, Node and the system say, after the server's own  |

- `ServerVocabulary.of({ routes })` writes the vocabulary that has all of it.
  A route may hold a blank, as in `/orders/[order]`, which fits any one word of a path.
- The step of an error is the route that fits the path of its request.
  When none does, it is the longest with which the path begins.
  `/` is always among them, and the path itself is never told.
- A project with pages as well has one vocabulary for both: `ServerVocabulary.of({ routes, beside: pages })`.

## How it knows

- Node itself tells of each request that any part of the process answers, whatever framework that part uses.
  It also keeps apart which request an error belongs to.
- Bun tells of neither, and nor does Node for HTTP/2.
  There the makers call `answered` with the path and the status of each answer, and `error` with the path.

## What the makers call

- `tellReflex` is called once, at the start, with the address of the project at Reflex, its version and its vocabulary.
- It gives back `event`, `error`, `answered` and [`ran`](#jobs), `isOn` and `turn` for the switch,
  and [`end`](#when-it-ends).
- All of it is of whoever started the server, unless the makers say otherwise.
  `by('agent')` gives the same four for what an agent caused, and `by('pipeline')` for what nobody asked for at that moment.
  Each cause goes in messages of its own. What a test started stays a test's.
- One server may tell the errors of other processes as well, such as those that it reads from their logs.
  `error(thrown, path, { version })` says which version that process runs, and no request here has to do with it.
  A message has one version, so each version goes in messages of its own.
  How often such a process ran is told by [`ran`](#jobs) alone.
- A process that may not send tells another one what broke, and never the error itself.
  `sentenceIn(thrown, vocabulary)` gives it the known sentence, or `null` for an unknown one.
  It is what Reflex would have been told, so the other one hands it to `error` as it is.
- A server without a version tells nothing, and neither does one that a test started.
- [The switch](sending.md#the-switch) turns it off as well, and `REFLEX_TELEMETRY=print` writes what it would send.
- `turn('off')` and `turn('on')` are the switch of a server that runs, until it ends: its makers remember it themselves.
  What waits as it turns off is forgotten, and so is what happens until it is on again.
  It turns on nothing that the environment turned off, and says so.
- Nobody is asked, for it is the makers' own.

## Jobs

- A server may do much that nobody asked it for: a job at a set time, a queue that it works off, a part that is a plugin.
- `ran()` tells that it did one. That counts as a run, as a request does, so
  [a repair](../007-problems/problems.md#proven) there can be proven.
- `by('pipeline').ran()` says that nobody asked for it at that moment.
- `ran({ version })` says which version did it, for another process or a part that is read anew while the server runs.
  Each such version is to tell its jobs, or no repair in it is ever proven.
- It tells no name of the job. That is [an event](../006-counting/names.md).

## Where an error arose

- A server that runs from its source tells [the line](../007-problems/spots.md#code-that-runs-as-it-is) of each error.
  That needs no source map, and works with Bun, with Node, and with whatever keeps the lines of TypeScript.
- Only files below `folder` are named, by their path from there: the folder that the server starts in, unless its
  makers name another (default).
  It is best that of the repository, for an agent opens the file there.
- It needs the key of the account's sites as `key`, or a Reflex at home.
- Of an error of another process no line is told, for its stack is that of whoever read it.
- An answer of 500 has no line, unless the server hands the error over.

## When it is sent

- Requests and events are told once a minute, and an error within a second, with all that waits (default).
- What is the same is told once, with how many times it came, so a flood of one error is a single thing.
- When 100 events or 50 errors wait that all differ, they are told at once (default).
- It holds no answer up, never throws, and does not keep a process alive.
- When Reflex does not take a message, a line in the server's own log says so, and that message is lost.
  When it [left something out](messages.md#what-is-left-out), a line says what that was, and the rest counts.
  What happens often takes ever fewer lines.
  A server whose log wakes somebody gives a function of its own as `note`, which is handed what happened.

### When it ends

- `await reflex.end()` sends all that waits, and is done once Reflex answered, after five seconds at most.
  A server that hears the signal to stop calls it last, right before it ends:
  `process.on('SIGTERM', async () => { await reflex.end(); process.exit(0) })`.
- It never throws. What happens after it is told as before.
- As the process ends, what still waits is sent in the same way as [that of a tool](tool.md#how-it-is-sent).
- A signal that the server does not hear takes the last minute of requests along.

## A Worker

- `tellReflex` of `/worker` is called once, at the top of the module, where it does nothing yet.
  It needs `waitUntil` of `cloudflare:workers`, which goes for a request, a cron and a Durable Object alike.
- It gives back `event`, `error`, `answered` and `ran`, and knows of nothing by itself: the makers call each of them.
- All of it is of a person, unless the makers say otherwise: `by('test')` gives the same four for a test, and so it
  does for a pipeline and for an agent.
- Cloudflare leads no Worker to another one of the same zone by its public address, and answers 404.
  All of `workers.dev` of one account is one zone. So where Reflex runs in the same one, `fetch` hands over what takes the message there, such as a binding of
  Reflex itself: `fetch: (address, init) => env.REFLEX.fetch(address, init)`.
  The [small address](site.md#what-it-does-with-it) of a site takes the same.
- What comes within five seconds in one isolate goes together, for a Worker may only go on for so long (default).
  There are many isolates at once, so a Worker sends more messages than a server does.
  One that is stopped in between loses what waited, and tells what comes after it as before.
- An error says [where in the packed code](../007-problems/spots.md) it arose, so `reflex maps` goes for its folder too.
- A repair is proven by the requests and the jobs that ran without the error, so a Worker that calls neither `answered`
  nor `ran` proves none.
- A Durable Object stays awake for those five seconds, which is paid for.
- There is no switch and nothing to print, for a Worker has no environment that somebody sets for one run.
