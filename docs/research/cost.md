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

- A message takes the processor about 1.5 ms, of which half is the request itself.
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

### A message that wakes its project

Cloudflare puts the object of a project to sleep some seconds after its last question, and the next one wakes it.
These are the minutes in which one message came to Runa, and so found it asleep, on 1 January 2027:

| A message to Runa                     | Processor     | Rows read |
| ------------------------------------- | ------------- | --------- |
| that found it awake                   | about 0.5 ms  |           |
| that woke it, by the code of that day | 3.0 to 5.1 ms | 158       |
| that woke it, by the code before it   | 17 to 32 ms   | 233       |

- It is asked something about twice a minute, and about half of that wakes it.
- What made the difference is that waking goes through none of the vocabulary:
  [while nobody asks](../specs/003-system-architecture/architecture.md#while-nobody-asks).

### The pages of a hosted Reflex

Each was asked 40 times, and this is the time from the question to the first byte, half of the time, on 1 January 2027:

| Page                                          | Time   |
| --------------------------------------------- | ------ |
| the first page, of eight projects             | 150 ms |
| minis.gg, with 21,000 events and 105 problems | 370 ms |
| LiveDoc, with 10,000 events                   | 190 ms |
| Spinner                                       | 170 ms |
| Runa, with 200 events                         | 95 ms  |

- So a page of a project with many events is far over [the 100 ms](../specs/004-interface-design/pages.md#how-fast) that we want.
  At home half of it for minis.gg is the object of the project, and half the Worker, which holds each of the 1,400
  events that came against the days before it to find what changed.
- By the code of that morning minis.gg took 760 ms, LiveDoc 480 and Spinner 320.
  The Worker made groups of events that no such page shows, and summed each event up to six times.
- What the object does for it grows by the day, for each event has a row for each day on which it came.
  Minis.gg adds 2,000 of those a day. At home its object took 68 ms to say what happened there in its four days.
  With 60 days like the last one, which I made up, that is 117 ms, and with a year of them 430 ms.
  More than half of those 430 ms adds up the days before the last 60.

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
