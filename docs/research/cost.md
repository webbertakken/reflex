# What does a message cost, and how long does it take?

Measured on 26 December 2026 with `yarn workspace @reflex/worker measure`, on `workerd` 1.20261217.1.

## The rows of a message

- Cloudflare asks 1 dollar for a million rows written, those of an index included, and 0.001 for a million read:
  [pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).
- These are the rows of each kind of message, as `workerd` itself counts them:

| A message                                                  | Rows written | Rows read | A million of them, written |
| ---------------------------------------------------------- | ------------ | --------- | -------------------------- |
| a visit, by somebody who was here yesterday                | 3            | 6         | $3.00                      |
| a visit, by somebody new                                   | 5            | 8         | $5.00                      |
| what a visit tells later, with two events                  | 3            | 7         | $3.00                      |
| a run of a tool, in a repository that ran before           | 2            | 7         | $2.00                      |
| the first run of a repository in a month, in three folders | 6            | 9         | $6.00                      |
| a thousand requests that a server answered                 | 1            | 3         | $1.00                      |
| a visit with an error that is known                        | 5            | 10        | $5.00                      |
| a visit with an error that nobody saw before               | 11           | 10        | $11.00                     |
| the first message of an hour                               | 5            | 7         | $5.00                      |

- A million messages ask for a million requests of the Worker (0.30 dollars) and of the object (0.15) as well.
- So a million messages cost 2 to 6 dollars, and most of it is rows.
- The paid plan includes 50 million rows and a million requests of objects each month.
  So a million messages in a month cost nothing more than the plan does: worked out from the prices, not seen on a bill.

## The time of a message

A Reflex at home, after a month of 100,000 messages, on a machine that had two to three times as much to do as it could:

| Asked                                 | Half   | 95 %    | 99 %    | Processor |
| ------------------------------------- | ------ | ------- | ------- | --------- |
| nothing: an address that is not there | 0.5 ms | 4.4 ms  | 11.0 ms | 0.3 ms    |
| a message, with its data in memory    | 1.6 ms | 5.4 ms  | 11.3 ms | 1.1 ms    |
| a message, with its data on the disk  | 8.4 ms | 19.9 ms | 36.2 ms | 1.5 ms    |
| the first page                        | 6.2 ms | 20.9 ms | 58.3 ms | 5.4 ms    |

- A message takes the processor about 1 ms, of which the ledger takes a quarter.
- The rest of the wait is the disk: every answer waits until it is written down.
  Writing 4 KB to that disk for certain took 4 ms at the time, and 10 ms once in twenty times.
- We want 95 % of the messages answered within 5 ms. Here an empty answer took almost as long, so it is not proven.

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
