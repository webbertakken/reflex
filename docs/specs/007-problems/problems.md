# Problems

## What an error tells

- An error tells its step, its known words, and the versions and the platform it happened on.
- The product blanks every other word on the machine itself, before anything is sent.
- Reflex refuses an error that holds any other word, because anybody can send it one without the product.
- An error in which the product recognises nothing is **unknown**: it tells its step, versions and platform.

## Whose an error is

- Every known sentence has an **owner**: the product, or its user.
- It names the kind of its repair as well: [trust](../008-tasks/tasks.md#trust).
- The product's own errors, and unknown ones, make a problem.
- A user's own errors, such as code that does not compile, are counted and make none.
- They do make one when many projects suddenly have the same.

## One problem

- Errors of a product that say the same in the same step are one problem (default).

## From the first error to the proof

| A problem is | When                                                           | How it is known |
| ------------ | -------------------------------------------------------------- | --------------- |
| new          | its first error came                                           | counted         |
| waiting      | its task is on the queue                                       | decided         |
| in hand      | an agent has the task                                          | said            |
| repaired     | the agent named the version that holds the repair              | said            |
| being proven | that version runs, and fewer than 3 errors were to be expected | expected        |
| proven       | 3 errors were to be expected from that version, and none came  | counted         |
| back         | an error came from that version, or from a later one           | counted         |

## Proven

- Reflex proves a repair, never the agent that made it:
  [errors that do not come](../../adr/0009-errors-that-do-not-come-prove-a-repair.md).
- What was to be expected: the errors in each run of the versions before, times the runs of the version with the repair.
- A run is a run of a tool, or a visit to a site (default).
- Three expected errors stay away by chance once in twenty times, so the proof can be wrong (default).
  An error that comes later still brings the problem back.
- **Reaction time** is the time from the first error of a problem until the version came out that was proven.

## Solved in a version

- A problem is solved in a version: the one that holds its repair.
- An error from an older version is counted, and changes nothing.
- The first error from that version, or from a later one, brings the problem back.
