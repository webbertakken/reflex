# Problems

## What an error tells

- An error tells its step, its known words, and the versions and the platform it happened on.
- The product blanks every other word on the machine itself, before anything is sent.
- Reflex refuses an error that holds any other word, because anybody can send it one without the product.
  So steps and platforms are from closed lists too, and a version is a number like 1.0.4, or a commit (default).
- An error in which the product recognises nothing is **unknown**: it tells its step, versions and platform.

## Known sentences

- A product keeps a list of the sentences that it, or a tool it runs, may write in an error.
- In `can't load [file]` the word in brackets is a **blank**: it says what stood there, and never which one.
- The product looks for its sentences in the error, and tells the first of its list that is in there.
  So the list goes by what explains most, for a log often begins with a line that does no harm (default).
- What is sent is the sentence as it stands in the list, so that anybody can read what leaves a machine.
- The list may say in plain words what it means, such as "Builds run out of disk while they pull an image.".
  That is the heading of its problem; without it the known words are (default).
- A sentence is found on any line, whatever stands around it, but never inside a longer word (default).

## Whose an error is

- Every known sentence has an **owner**: the product, or its user.
- It names the kind of its repair as well: [trust](../008-tasks/tasks.md#trust).
- The product's own errors, and unknown ones, make a problem.
- A user's own errors, such as code that does not compile, are counted and make none.
- They do make one when many projects suddenly have the same.
- An error that a test caused makes none, for a test breaks things on purpose (default).

## One problem

- Errors of a product that say the same in the same step, in the same place, are one problem (default).
- The pages of a site on which they came stand beside that, and split no problem (default).
  One page points at that page, and many point at what they share.
- A page goes 30 days after the last error there, as what an error ran on does.

## From the first error to the proof

| A problem is | When                                                            | How it is known |
| ------------ | --------------------------------------------------------------- | --------------- |
| new          | its first error came                                            | counted         |
| only counted | a person chose not to have it repaired                          | decided         |
| waiting      | its task is on the queue                                        | decided         |
| in hand      | an agent has the task                                           | said            |
| repaired     | the agent named the version that holds the repair               | said            |
| being proven | that version runs without the error, and not often enough yet   | expected        |
| proven       | it ran so often without the error that chance is no explanation | counted         |
| back         | an error came from that version, or from a later one            | counted         |

## Proven

- Reflex proves a repair, never the agent that made it:
  [errors that do not come](../../adr/0009-errors-that-do-not-come-prove-a-repair.md).
- It counts runs and errors from the problem's first error on: in the versions without the repair, and in those with it.
- A run is a run of a tool, a visit to a site, or a request that a server answered (default).
  It tells the same problem once, and it counts for the problems of its own place.
- What was to be expected is the errors in each run without the repair, times the runs with it.
  The first error only starts the clock, so it is not among them.
- A repair is proven once chance would explain the silence only once in twenty times (default).
  So a proof can be wrong, and an error that comes later still brings the problem back.
- After many errors that is when three more were to be expected.
  After few it takes longer, and an error that came once is never proven: [the measurements](../../research/proof.md).
- **Reaction time** is the time from the first error of a problem until the version came out that was proven.

## Solved in a version

- A problem is solved in a version: the one that holds its repair.
- An error from an older version is counted, and changes nothing.
- The first error from that version, or from a later one, brings the problem back.
  Then a person can have it repaired again, or have it only counted.
- A repair is judged by every error that comes, by the first message of each hour, and when somebody looks (default).
- A version is later when it came out later, and has no lower number (default).
  So a new 1.0.4 is not in the 2.0.0 of last month, nor in an old 0.9.1 that somebody still runs.
- A version came out when Reflex first heard of it: from a message, or from who named it (default).
  In each place it comes out by itself, for a site and a tool of one product have versions of their own.
