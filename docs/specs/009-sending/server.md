# A server

How a server of the makers tells Reflex what it answers and what goes wrong there, with one call.

- It comes in [the same package](tool.md#the-package) as the part for a tool.

## What needs no words

| What                         | How                                                               |
| ---------------------------- | ----------------------------------------------------------------- |
| requests                     | how many it answered                                              |
| errors that nothing caught   | their route, and the system and the runtime that it ran on        |
| answers of 500 and above     | an unknown error in that route, unless the server handed one over |
| the sentences of most errors | what JavaScript, Node and the system say, after the server's own  |

- `ServerVocabulary.of({ routes })` writes the vocabulary that has all of it.
  A route may hold a blank, as in `/orders/[order]`, which fits any one word of a path.
- The step of an error is the route that fits the path of its request.
  When none does, it is the longest with which the path begins.
  `/` is always among them, and the path itself is never told.
- A product with pages as well has one vocabulary for both: `ServerVocabulary.of({ routes, beside: pages })`.

## How it knows

- Node itself tells of each request that any part of the process answers, whatever framework that part uses.
  It also keeps apart which request an error belongs to.
- Bun tells of neither, and nor does Node for HTTP/2.
  There the makers call `answered` with the path and the status of each answer, and `error` with the path.

## What the makers call

- `tellReflex` is called once, at the start, with the address of the product at Reflex, its version and its vocabulary.
- It gives back `event`, `error` and `answered`.
- A server without a version tells nothing, and neither does one that a test started.
- [The switch](sending.md#the-switch) turns it off as well, and `REFLEX_TELEMETRY=print` writes what it would send.
- Nobody is asked, for it is the makers' own.

## When it is sent

- Requests alone are told once a minute, and an event or an error within a second, with all that waits (default).
- A second has room for 100 events and 100 errors, and what is more is lost (default).
  So a server never sends more than Reflex takes from [one address](messages.md#how-much-is-taken).
- As the process ends, what waits is sent in the same way as [that of a tool](tool.md#how-it-is-sent).
  A signal that the server does not hear itself takes the last minute of requests along.
- It holds no answer up, never throws, and does not keep a process alive.
- When Reflex does not take a message, a line in the server's own log says so, and that message is lost.
  What happens often takes ever fewer lines.

## What it is not for yet

- A function that lives for one request, such as a Worker, has no minute to add up.
  It would send a message for each request (default).
