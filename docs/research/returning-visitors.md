# How long does a browser remember a visitor?

Read and measured on 26 December 2026.

## What Safari does

- WebKit "deletes all cookies created in JavaScript and all other script-writeable storage after 7 days of no user
  interaction with the website": [Tracking Prevention in WebKit](https://webkit.org/tracking-prevention/).
- Interaction is a click, a tap or a key; scrolling is not.
- A cookie that the site's own server sets is not among them.
  It is capped at 7 days as well when the answer comes from a stranger's address under the site's name.
- Safari had 16 % of all browsing in November 2026, and 18 % of that on phones in the Netherlands:
  [Statcounter](https://gs.statcounter.com/browser-market-share).

## What that does to the counts

What is left of each count in Safari, when a browser remembers by itself.
Simulated with the rules of `packages/counting/src/visitor.ts`, 4,000 visitors a row over a year:

| Somebody who comes on average | Month over month | Three months in a row | Visitors a month |
| ----------------------------- | ---------------- | --------------------- | ---------------- |
| every 2 days                  | 94 %             | 73 %                  | 117 %            |
| every 4 days                  | 56 %             | 7 %                   | 191 %            |
| once a week                   | 27 %             | 0 %                   | 200 %            |
| every 2 weeks                 | 10 %             | 0 %                   | 165 %            |
| once a month                  | 5 %              | 0 %                   | 132 %            |

- Whoever is forgotten comes back as new, so returning is counted too low and visitors too high.

## Three months in a row, for repositories

- Repositories have shared numbers and remember nothing; three tallies together tell who was in each of them.
- Simulated with `Tally.inEvery`, with 5 % leaving and 6 % joining in a month:

| Repositories | Places | Month over month, off by | Three months in a row, off by |
| ------------ | ------ | ------------------------ | ----------------------------- |
| 200          | 512    | 3.5 %                    | 3.6 %                         |
| 1,000        | 2,048  | 1.6 %                    | 1.7 %                         |
| 5,000        | 8,192  | 0.9 %                    | 1.0 %                         |
| 10,000       | 16,384 | 0.7 %                    | 0.7 %                         |
| 20,000       | 16,384 | 0.6 %                    | 0.7 %                         |
