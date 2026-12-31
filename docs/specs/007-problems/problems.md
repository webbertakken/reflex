# Problems

## What an error tells

- An error tells its step, its known words, and the versions and the platform it happened on.
- The project blanks every other word on the machine itself, before anything is sent.
- Reflex [leaves out](../009-sending/messages.md#what-is-left-out) any other word, because anybody can send it one
  without the project.
  So steps and platforms are from closed lists too, and a version is a number like 1.0.4, or a commit (default).
- An error in which the project recognises nothing is **unknown**: it tells its step, versions and platform.

## Known sentences

- A project keeps a list of the sentences that it, or a tool it runs, may write in an error.
- In `can't load [file]` the word in brackets is a **blank**: it says what stood there, and never which one.
- The project looks for its sentences in the error, and tells the first of its list that is in there.
  So the list goes by what explains most, for a log often begins with a line that does no harm (default).
- What is sent is the sentence as it stands in the list, so that anybody can read what leaves a machine.
- The list may say in plain words what it means, such as "Builds run out of disk while they pull an image.".
  That is what [its problem is called](#what-it-is-called).
- A sentence is found on any line, whatever stands around it, but never inside a longer word (default).

## Whose an error is

- Every known sentence has an **owner**: the project, or its user.
- It names the kind of its repair as well: [trust](../008-tasks/tasks.md#trust).
- The project's own errors, and unknown ones, make a problem.
- A user's own errors, such as code that does not compile, are counted and make none.
- They do make one when many repositories suddenly have the same.
- An error that a test caused makes none, for a test breaks things on purpose (default).

## One problem

- Errors of a project that say the same in the same step, in the same place, are one problem (default).
- An unknown error says nothing, so the file of the makers in which it arose tells it apart, where that is known:
  [unknown errors](#unknown-errors-in-packed-code).
- The pages of a site on which they came stand beside that, and split no problem (default).
  One page points at that page, and many point at what they share.
- A page goes 30 days after the last error there, as what an error ran on does.

## What it is called

A problem is called by what went wrong and where, on every page and in every text, so that four alike are told apart.

- **What** is what its sentence means, or else its known words.
  The name of a log line is made a sentence: `mail.call.failed` reads as "Mail call failed".
  Its own words stand beside it on its page, to the letter.
  A name in it is written as people write it, such as GitHub and API.
- Of an unknown error it is what somebody lost by it, where the makers [say that of its step](../006-counting/names.md#a-step):
  "Somebody could not get into a room.", or "Nobody noticed, for the round after it does the same."
  Where it was is told on its page then.
  Without that it is "Something went wrong". Both name the file of the makers from which it came.
- **Where** is what the makers [call its step](../006-counting/names.md#a-step), or the name of its page.
  Without either it is the best that the step says: `/relay/webhook` reads as "relay webhook" (default).
  An example: "A piece of a page did not load on "Fares of a day"."
  It is not said twice: "Plugin mail send failed" of the step `/plugin/mail` says it already.
  Before a meaning with a second clause it stands first: "On "Fares": The page differs, so it is drawn again."
- The stage of a tool stands there only when it has such a name, or when nothing else is known (default).
- What is measured is called by how far it is over its budget.

## Unknown errors in packed code

This goes for a browser, and for a server that tells where in its code an error arose.

- Those that arose in the same file of the makers, in the same step, are one problem.
- The file is that of the [spot](spots.md) that Reflex keeps, when that is in the makers' own code.
  Without one, as where no source map tells it, there is one problem for all of them in a step.
- The line does not tell them apart, for it moves with every version.
- Its heading names the file, on a page and in the text for an agent.
- A visit may meet several files in one step, and tells each once.
  An unknown error that comes later in a visit so says where those before it arose, in the packed code.
  Reflex leaves it out when that was in the same file.
- A visit tells at most five unknown errors in one step (default).

### Before the file was known

- An error that came before its source map did stays where it is: in the problem without a file.
  The next one, whose file is known, begins the problem of that file.
- So the problem without a file goes quiet, and that must not prove its repair.
  While a repair of it holds, the first unknown error of its step from that version on speaks against it.
  Whatever its file is, it brings the problem back, and those after it go to the problems of their own files.
- That holds only for a problem that may have errors of any file: one with an error from a version without a source map,
  or from before Reflex told files apart (default).
- An error in a file that has a problem already is always that one's (default).

### When a file gets another name

- An error in a file that is new begins a problem of its own, and that of the old name goes quiet.
- So that must not prove a repair there either.
  An unknown error of its step speaks against it when the version that tells it no longer has the old file,
  and no version before the repair had the new one.
  The problem comes back, and goes on under the new name with its number and its history.
- When several files are gone, it is the one with the same name in another folder.
  Without such a one it is the problem that was repaired last (default).
- Only source maps that are kept can tell this. Without one of before the repair that has the old file, the new file
  has a problem of its own.

## From the first error to the proof

| A problem is | When                                                            | How it is known |
| ------------ | --------------------------------------------------------------- | --------------- |
| new          | its first error came                                            | counted         |
| only counted | a person chose not to have it repaired                          | decided         |
| closed       | a person saw that it is over, or newer versions ran without it  | decided         |
| waiting      | its task is on the queue                                        | decided         |
| in hand      | an agent has the task                                           | said            |
| repaired     | the agent named the version that holds the repair               | said            |
| being proven | that version runs without the error, and not often enough yet   | expected        |
| proven       | it ran so often without the error that chance is no explanation | counted         |
| back         | an error came from that version, or from a later one            | counted         |

## What goes on

- Errors **go on** when three or more came in 24 hours, the next is due within six hours,
  and chance still explains how long none has come (default).
- What goes on needs somebody now, unless it [hits very few](#what-hits-very-few).
  It stands before all that does not.
- Two errors are a slip, however shortly they came after each other.

## What hits very few

- What goes on **hits very few** when fewer than one in 1,000 runs of the versions that have it meet it,
  and its makers named nothing that somebody could not do there (default).
- An unknown error of which the makers say that [nobody notices it](../006-counting/names.md#a-step) hits nobody, however often it comes.
- It can wait on every page, and stands behind what goes on for more.
- Where nobody counted the runs, or its errors come in no run, it does not hit very few: nobody knows.
  It asks then, and says [in how many bursts](../004-interface-design/parts.md#the-harm) it came.
- That it was quiet for a while and came back changes none of this.

## Proven

- Reflex proves a repair, never the agent that made it:
  [errors that do not come](../../adr/0009-errors-that-do-not-come-prove-a-repair.md).
- It counts runs and errors from the problem's first error on: in the versions without the repair, and in those with it.
- A run is a run of a tool, a visit to a site, or a request that a server answered or a job that it did (default).
  It tells the same problem once, and it counts for the problems of its own place.
- What was to be expected is the errors in each run without the repair, times the runs with it.
  The first error only starts the clock, so it is not among them.
- A repair is proven once chance would explain the silence only once in twenty times (default).
  So a proof can be wrong, and an error that comes later still brings the problem back.
- Errors that stayed away before and came back prove nothing by staying away for as long again (default).
  So on a server a repair is proven after its longest such pause at the earliest.
- After two or three errors a page says no moment, and that it came too seldom for that (default).
  There each hour in which an older version still runs moves the proof by up to 19 hours.
- After many errors that is when three more were to be expected.
  After few it takes longer, and an error that came once is never proven: [the measurements](../../research/proof.md).

### On a server the hours count as well

- An error on a server may come in no run at all: from a job, from another process, or from a part that is read anew.
  Such errors come by the clock, however many requests there are.
- So the hours have to say the same as the runs before a repair there is proven (default).
  What was to be expected is what the runs say or what the hours say, whichever is less.
- The hours before are those from the first error until the repair came out,
  or until the last message of a version without it, when that is later.
  Those after it are from the first message of a version with it until the last one.
- Where more errors came than runs were told, a page does not say in how many runs they come.

### How fast it was

- **Reaction time** is the time from the first error of a problem until the version came out that was proven.

## What stopped

- Errors can stop though nobody told of a repair. Then nobody has to repair the problem any more: Reflex
  [closes it by itself](#closed-by-itself) where newer versions tell enough, and else asks whether to close it.
- They stopped when none came for an hour or more, and chance would explain that only once in twenty times (default).
  Nor did they stop while that is no longer than they once stayed away before they came back (default).
  Then a page says so: "It was quiet for 14 hours before, and came back."
- They stopped as well when newer versions ran without them for so long that it would prove a repair (default).
  Then an older version may still have them.
- What a user of a project does wrong never asks, and [what is measured](../015-measurements/measurements.md)
  is closed by its rounds.

## Closed by itself

- Reflex closes a problem that waits for a person once newer versions ran without its errors for so long that it would
  prove a repair (default).
  Something that changed by then took its cause away, and nobody has to say so.
- One whose repair did not hold is closed so as well, by the versions after the last one that had it.
- What is only silent stays open, for nothing else changed: its cause may still be there.
  So does an error that came once, for no count can prove that it is gone.
- It says why, in runs of the newer versions, or in hours where its errors come in no run.
- It is closed in the first of those versions: an error from that one, or from a later one, brings it back.
  Nobody ever decided about it, so with [autofix](../008-tasks/tasks.md#autofix) it goes to an agent then.
- Whoever was away sees it under Look, and can open it again.
  What a person opened again, only a person closes (default).
- It is looked for with the first message of each hour, and when somebody looks (default).
- Nobody made a repair, so none is proven, and no [trust](../008-tasks/tasks.md#trust) grows from it.

## Closed by a person

- A person can close a problem that waits for a go, or whose repair did not hold.
- It is closed in the last version there is: an error from that one, or from a later one, brings it back.
  An error from an older version is counted, and changes nothing.
- What comes back asks as it did before, and says that somebody had closed it.
- Nobody made a repair, so none is proven, and no [trust](../008-tasks/tasks.md#trust) grows from it.
- Until it comes back a person can open it again, have it repaired after all, or have it only counted.

## Solved in a version

- A problem is solved in a version: the one that holds its repair.
- An error from an older version is counted, and changes nothing.
- The first error from that version, or from a later one, brings the problem back.
  Then a person can have it repaired again, or have it only counted.
- A repair is judged by every error that comes, by the first message of each hour, and when somebody looks (default).
- A version is later when it came out later, and has no lower number (default).
  So a new 1.0.4 is not in the 2.0.0 of last month, nor in an old 0.9.1 that somebody still runs.
- A version came out when Reflex first heard of it: from a message, or from who named it (default).
  In each place it comes out by itself, for a site and a tool of one project have versions of their own.
