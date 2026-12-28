# Visitors

How many different visitors a project has and how many of them return, without telling one from another.
Repositories are counted in another way: [counting](counting.md).

## What a browser carries

- Three dates: the day of its last visit, the month of its first, and the month since which it came every month.
- Nothing that tells it from another browser: [a browser counts itself](../../adr/0007-a-browser-counts-itself.md).
- They are in a cookie that the site's own server sets, for Safari soon forgets what a page stored:
  [returning visitors](../../research/returning-visitors.md).
- Whoever looks it up in their browser can read them: `last=2026-12-26&first=2026-10&since=2026-10`.

## Who turns the dates into words

- The site's own server does: it reads the three dates, works out the words and sets the dates anew.
- It passes only the words on to Reflex; the dates are written nowhere, and stand in no log.
- It goes by its own clock, so a wrong clock in a browser changes nothing.
- Its address is on the site's own host, never a name that leads to Reflex: there Safari forgets after 7 days as well.
- No script can read the cookie, and it goes to that address alone (default).
- A site that others show in a frame says so by `isFramed`.
  Its cookies then go along in that frame too, and a browser keeps them apart for each site that shows it.
  So somebody who comes both ways is two visitors, as with two browsers.
- It lasts 400 days from the last visit, the longest that Chrome allows (default).
- One that cannot be read counts as none (default).
- The switch takes the dates away, and leaves "off" in a cookie of its own, `reflex-off` (default).
  Version 0.1.0 left it in the place of the dates, and that counts as well.
  So the answer to a visit that was under way can bring dates back, and still count nobody.
  The next visit takes those away.
- "Off" lasts 400 days from the last visit as well; switched on again, the next visit is the first (default).
- How it is written is fixed for good, because a browser whose dates cannot be read is counted as new.
  `packages/counting/src/visitor-cookie.test.ts` holds one that must always be read.

## The words

- On the first visit in a day, in a week and in a month, a word says which of three this visitor is:
  - **new**: never here before;
  - **returning**: here in the period just before as well;
  - **regained**: here before, but not in the period just before.
- On the first visit in a month another word says whether this is at least the third month in a row.
- One more says when it is one, two or three months after the month in which the visitor was new.
- Each word is told once in its period and counted apart, so nothing links two visits, or two words of one.
- Days are UTC, and weeks begin on Monday.
- A word names the day it is about, and counts when that is today or yesterday (default).

## What can be read

| Question                                                         | Answer                                                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| how many different visitors in a day, a week or a month          | new + returning + regained                                                             |
| day over day, week over week, month over month                   | returning, as a share of all visitors of the period before                             |
| three months in a row                                            | those in at least their third month, also as a share of all visitors two months before |
| how many of a month's new visitors are here 1, 2, 3 months later | those who say so, as a share of that month's new                                       |

- These counts are exact for browsers that remember.
  `packages/counting/src/visitor.test.ts` compares each with a crowd of which it knows who came.

## What a visit tells

- A visit is a tab of a browser, from opening until closing.
  In a tab that stays open, [another day or another version](../009-sending/site.md#a-visit) begins another one.
- It tells each stage that it reaches once, from the project's own list.
- No number links the stages of a visit.
  What must be known of the way between them, the browser works out itself and tells in words from the list (default).

## What it cannot tell

- It counts browsers and not people: one person on two devices is two visitors.
- A browser that was cleared is new again, and one that may not remember tells nothing.
- A project with accounts can count people in its own records, and hand Reflex the number (default).
- A question that nobody thought of cannot be asked of the past, for only counts were kept.

## What a project can leave out

- **Returning visitors**: then it counts visits alone, and needs no cookie.
  A visit begins when a page is opened from outside the site.
- **Pages**: then it counts the site as a whole, and only an error names a part of it.
