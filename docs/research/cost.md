# What does a message cost, and how long does it take?

Measured on 1 January 2027 with `yarn workspace @reflex/worker measure 100000 1000`, on `workerd` 1.20261217.1.

## The rows of a message

- Cloudflare asks 1 dollar for a million rows written, those of an index included, and 0.001 for a million read:
  [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).
- These are the rows of each kind of message, as `workerd` itself counts them:

| A message                                                  | Rows written | Rows read | A million of them, written |
| ---------------------------------------------------------- | ------------ | --------- | -------------------------- |
| a visit, by somebody who was here yesterday                | 4            | 11        | $4.00                      |
| a visit, by somebody new                                   | 6            | 13        | $6.00                      |
| what a visit tells later, with two events                  | 4            | 14        | $4.00                      |
| a run of a tool, in a repository that ran before           | 3            | 12        | $3.00                      |
| the first run of a repository in a month, in three folders | 7            | 14        | $7.00                      |
| a thousand requests that a server answered                 | 2            | 5         | $2.00                      |
| a visit with an error that is known                        | 6            | 15        | $6.00                      |
| a visit with an error that nobody saw before               | 12           | 49        | $12.00                     |
| the first message of an hour                               | 7            | 16        | $7.00                      |

- One of those rows counts the message itself, for what [an account may use](../specs/014-accounts/accounts.md#what-it-may-cost).
  Only the first thousand of a month write it each time. Of more than that one in ten does, and then one in a hundred.
  So of a project that tells a million messages a month nearly each costs one row less than it says here.
- A million messages ask for a million requests of the Worker (0.30 dollars) and of the object (0.15) as well.
- So a million messages cost 1 to 6 dollars, and most of it is rows.
- The paid plan includes 50 million rows and a million requests of objects each month.
  So a million messages in a month cost nothing more than the plan does: worked out from the prices, not seen on a bill.

## The time of a message

A Reflex at home, after a month of 100,000 messages, with its data on the disk:

| Asked                                 | Half    | 95 %    | 99 %    | Processor |
| ------------------------------------- | ------- | ------- | ------- | --------- |
| nothing: an address that is not there | 0.9 ms  | 1.5 ms  | 1.9 ms  | 0.8 ms    |
| a message                             | 4.3 ms  | 6.2 ms  | 8.0 ms  | 1.5 ms    |
| the first page                        | 34.7 ms | 44.8 ms | 63.0 ms | 35.7 ms   |

- That was with a Worker that went through the styles of all pages for every request, 159 KB of them, to say what a page
  may do. It no longer does that [for a message](../specs/003-system-architecture/architecture.md#one-worker).
  Both on 2 January 2027 after a month of 20,000 messages, half of three turns on a machine that was far busier:

  | Processor                             | Before  | Since   |
  | ------------------------------------- | ------- | ------- |
  | nothing: an address that is not there | 1.58 ms | 0.64 ms |
  | a message                             | 2.02 ms | 1.28 ms |

- At Cloudflare the Worker took 2.7 ms for half of its requests in the hour before, and 1.4 ms in the one after.
  Most of those are messages.
- The rest of the wait is the disk: every answer waits until it is written down.
- We want 95 % of the messages answered within 5 ms, and here it is 6.
- On 26 December the first page took 5.4 ms of the processor. Since then it says what each project is there for,
  what its makers call bad and whether an error stopped by itself, and it judges that for each open problem.

A Reflex at Cloudflare on 27 December 2026, asked 200 times over one connection from 20 ms away:

| Asked                                 | Half  | 95 %   | 99 %   |
| ------------------------------------- | ----- | ------ | ------ |
| nothing: an address that is not there | 21 ms | 65 ms  | 157 ms |
| a message                             | 48 ms | 112 ms | 162 ms |
| the first page                        | 62 ms | 131 ms | 157 ms |

- So a message takes 26 ms more there than an empty answer, and 60 ms once in twenty times.
  The object writes to several places before it answers, and that is most of it: worked out from what it does at home.
- 5 ms there would take an answer before anything is kept, and then a message could be lost without a word.
  Nobody waits for that answer: a tool, a page and a site go on without it. So it stays as it is.

### A Worker that starts anew

- Cloudflare starts the Worker anew all day long, and tells how much of the processor that takes.
  On 31 December 2026 it was 110 seconds, and answering all 36,000 requests took 146.
- One start took some 55 ms, so there were about 2,000 of them: worked out, for Cloudflare does not count them.
  Outside of Amsterdam about one of five requests met one, and most of those are messages.
- So what hears a message is [a file without the pages](../specs/003-system-architecture/architecture.md#one-worker).
  At home a start went from 31 to 11 ms, half of 11 in three turns.
  At Cloudflare the half went from 56 to 30 ms, over 43 minutes in which there was one.
- A Worker that only ever hears messages takes 2 MB of memory, and took 8.
- Somebody who asks for a page from a Worker that just started waits as long as before, for that reads the rest as well.

### A message that wakes its project

Cloudflare puts the object of a project to sleep some seconds after its last question, and the next one wakes it.
These are the minutes in which one message came to LiveDoc, and so found it asleep, on 1 January 2027:

| A message to LiveDoc                  | Processor     | Rows read |
| ------------------------------------- | ------------- | --------- |
| that found it awake                   | about 0.5 ms  |           |
| that woke it, by the code of that day | 3.0 to 5.1 ms | 158       |
| that woke it, by the code before it   | 17 to 32 ms   | 233       |

- It is asked something about twice a minute, and about half of that wakes it.
- What made the difference is that waking goes through none of the vocabulary:
  [while nobody asks](../specs/003-system-architecture/architecture.md#while-nobody-asks).

### The pages of a hosted Reflex

Each was asked 30 times in the night to 2 January 2027.
This is the time from the question to the first byte, half of the time:

| Page                                          | Time   |
| --------------------------------------------- | ------ |
| the first page, of eight projects             | 135 ms |
| minis.gg, with 22,000 events and 105 problems | 210 ms |
| what happened in minis.gg                     | 190 ms |
| what happened in all projects                 | 280 ms |
| LiveDoc, with 10,000 events                   | 100 ms |
| Spinner                                       | 105 ms |
| Runa, with 200 events                         | 55 ms  |
| the daybook of all projects                   | 130 ms |

- So a page of a project with many events is still over [the 100 ms](../specs/004-interface-design/pages.md#how-fast)
  that we want. For minis.gg its object takes some 110 ms of the processor at Cloudflare, and the Worker some 80.
- By the code of the afternoon before minis.gg took 320 to 420 ms, what happened there 280 to 380, and what happened in all
  projects 450 to 610. LiveDoc took 170 to 200 ms, Spinner 160 and Runa 100. Three things made the difference:
  - The Worker compares only what came often enough for a change: 211 of the 1,468 events that came to minis.gg.
  - A page asks its project once, where it asked twice.
  - What several parts of a page ask of the database is read once. Of 704 statements for minis.gg 388 were asked before.
- A project looks up the events of a name in its vocabulary, and goes through no others.
  Just woken, its object did the first page for minis.gg in 89 ms of the processor at home, and does it in 51.
  For LiveDoc that went from 67 to 47 ms.
- The daybook took 215 ms when it first asked each project for its last day, and then for that day.
- All of those were asked 30 times in a row, when all code had run before. A person opens one page after a rest, and then
  most of it runs for the first time. This is half of 6 first views, each after a minute of rest or more, and of the
  18 right after them, on 2 January 2027 from a machine that was busier than in that night:

  | Page     | The first view | Right after it |
  | -------- | -------------- | -------------- |
  | minis.gg | 415 ms         | 310 ms         |
  | LiveDoc  | 374 ms         | 169 ms         |
  | Spinner  | 276 ms         | 174 ms         |
  | Runa     | 180 ms         | 105 ms         |

- For its first page after a rest the object of Runa took 48 to 109 ms of the processor at Cloudflare, and then 14.
- So since that day the page of a project is begun
  [while its object still works](../specs/004-interface-design/pages.md#how-fast).
  At Cloudflare that cannot be told from before. Right after a first view minis.gg went from 353 to 328 ms and Runa from
  131 to 114, but LiveDoc from 167 to 194 and Spinner from 199 to 231, on two afternoons of a busy machine.
- Such a page likely waits longer for its data on the way from the object to the Worker than for the work on it:
  worked out, for the more an object sends, the longer its answer takes beyond the processor.
  These are of what happened in a project, asked 8 times in a minute on 2 January 2027, as Cloudflare tells them.
  What the object sends was weighed at home, with the data of the day before:

  | Project | What the object sends | Its processor | Until that has come |
  | ------- | --------------------- | ------------- | ------------------- |
  | Runa    | 40 KB                 | 11 to 20 ms   | 36 to 43 ms         |
  | Spinner | 266 KB                | 22 to 35 ms   | 115 to 126 ms       |
  | LiveDoc | 782 KB                | 15 to 21 ms   | 107 to 165 ms       |

  Of the 755 KB that LiveDoc sends for its own page 716 are the names of its events, and most of those never came.

- These times differ by the minute: minis.gg took 230 to 280 ms in five rounds that evening, and 410 ms in the first
  minute after the deploy.
- Somebody who presses a link waits less than that, for
  [a page may be fetched before it is opened](../specs/004-interface-design/pages.md#before-it-is-opened).
  These are from the press to the first paint in Chromium on a desktop, half of ten times (six for the tap, and twenty
  for the first page, on a machine that was far busier), after a rest of 300 ms:

  | Page opened                           | Not fetched ahead | Fetched ahead |
  | ------------------------------------- | ----------------- | ------------- |
  | minis.gg                              | 296 ms            | 85 ms         |
  | a problem of it                       | 93 ms             | 33 ms         |
  | minis.gg, by a tap on a small screen  | 277 ms            | 213 ms        |
  | the first page, from that of minis.gg | 358 ms            | 210 ms        |

- What the object does for a page grows by the day, for each event has a row for each day on which it came.
  Minis.gg adds 2,000 of those a day. At home its object takes 62 ms to say what happened there in its four days.
  With 60 days like the last one, which I made up, that is 100 ms, and with a year of them 310 ms.

## Log lines at full size

A Reflex at home with 60 million invented lines of 40 days, on 29 December 2026, on a machine with twice as much to do
as it could.
One project had 500,000 lines a day, and thirty others 33,000 each, all of them from 40 sources.
It took 25 GB: 340 bytes a line in the large one and 505 in the small ones, and 280 MB of memory.

| Asked, as a browser does, half of the time   | 24 hours | 7 days | 30 days |
| -------------------------------------------- | -------- | ------ | ------- |
| the lines of the large project               | 11 ms    | 12 ms  | 30 ms   |
| its errors                                   | 8 ms     | 10 ms  | 21 ms   |
| a word in its lines, common, rare or nowhere | 14 ms    | 14 ms  | 53 ms   |
| a field or a part of them                    | 36 ms    | 16 ms  | 53 ms   |
| the lines of all 31 projects                 | 103 ms   | 197 ms | 822 ms  |
| the errors of all of them                    | 67 ms    | 136 ms | 515 ms  |

- A thousand lines in one message took 26 ms, and one line 5 ms.
- A day of 500,000 lines took a second to forget. Nothing else is answered in that project meanwhile.
- The page of all projects asks each in turn, so it takes as long as they all do together.
