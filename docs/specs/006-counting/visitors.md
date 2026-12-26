# Visitors

How many different visitors a product has and how many of them return, without telling one from another.
Projects are counted in another way: [counting](counting.md).

## What a browser remembers

- Three dates: the day of its last visit, the month of its first, and the month since which it came every month.
- Nothing that tells it from another browser: [a browser counts itself](../../adr/0007-a-browser-counts-itself.md).
- Where they are kept is open, for Safari soon forgets what a page stored:
  [returning visitors](../../research/returning-visitors.md).

## What it tells

- On its first visit in a day, in a week and in a month, it says which of three it is:
  - **new**: never here before;
  - **returning**: here in the period just before as well;
  - **regained**: here before, but not in the period just before.
- On its first visit in a month it also says whether this is at least its third month in a row.
- It says when it is one, two or three months after the month in which it was new, too.
- Each word is told once in its period and counted apart, so nothing links two visits, or two words of one.
- Days are UTC, and weeks begin on Monday.
- A visit names the day it is about, and counts when that is today or yesterday (default).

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
- It tells each stage that it reaches once, from the product's own list.
- No number links the stages of a visit.
  What must be known of the way between them, the browser works out itself and tells in words from the list (default).

## What it cannot tell

- It counts browsers and not people: one person on two devices is two visitors.
- A browser that was cleared is new again, and one that may not remember tells nothing.
- A product with accounts can count people in its own records, and hand Reflex the number (default).
- A question that nobody thought of cannot be asked of the past, for only counts were kept.

## What a product can leave out

- **Returning visitors**: then it counts visits alone, and its browsers remember nothing.
  A visit begins when a page is opened from outside the site.
- **Pages**: then it counts the site as a whole, and only an error names a page.
