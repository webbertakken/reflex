# Faults

A **fault** is what warnings and errors in [log lines](logs.md) have in common when they say the same.
It is one row, however many lines there are.

## What makes it one

- Lines are of one fault when they are of the same project, have the same words, and arose in the same place.
- That place is the file and the function of the first own one in the stack; its line moves with every version.
- Neither the level nor the source tells faults apart: one fault in two processes is one.
- `info` and `debug` make no fault.

### Its words

- They are the first row of a line, with a blank for what changes from one line to the next.
- A page shows what stood in each blank when it last came, cut to 32 letters (default).
- The blanks are `<ts>`, `<uuid>`, `<url>`, `<path>`, `<ip>`, `<hex>`, `<str>` and `<num>`.
- They have at most 300 characters (default).

### Where it arose

- It is the first own place in the stack, such as `berths.ts:41 in moor`; else the part; else the source.

## A fault and a problem

A [problem](../007-problems/problems.md) comes from errors that a project told, and a fault from lines that it wrote.
The same thing going wrong may make both.

- When a known sentence of the project stands in the first row of a fault, and there is a problem with that sentence,
  the fault **is that problem**.
- Everywhere it then has the number, the heading and the state of the problem, and leads to its page.
  That page says how many lines there are, and leads to them.
- Of several problems with that sentence it is the newest.
- It has none of the choices below, for those of the problem count.
- So nobody meets the same thing under two names.
- A fault never becomes a problem by itself: a line cannot say in how many runs it did not come, so nothing proves it.

## Its states

| State     | When                                           |
| --------- | ---------------------------------------------- |
| new       | it first came less than 24 hours ago (default) |
| ongoing   | it first came longer ago                       |
| resolved  | somebody said so, and it has not come since    |
| came back | it came again after that                       |
| ignored   | somebody set it aside for a while              |

- **Resolve** says that it is over, and **Unresolve** takes that back.
  The next line of it brings it back at once.
- **Ignore** takes it off the list until 24 hours are over or 100 more lines of it came, whichever is first (default).
  Then it is new or ongoing again, and never came back: nobody said that it was over.
  **Unignore** ends it sooner, and so does Resolve.
- **Investigate** puts it on [the queue](../008-tasks/tasks.md), once at a time.
  From then on it stands as "Looked into", as "Waits for you" while the agent asks something, or as "Answered".
  The list and the page of each of its lines say that as well.
  What somebody resolved or ignores stands as that, and what came back after an answer as "Came back".
  The agent that takes it reads the page of the fault as a text.
  When it says in which version it is repaired, the fault is resolved; that is said and not proven.
  When it finds nothing to repair, it answers why, and the fault stays as it is.
  The page of the fault then says what came of it, and it can be asked again.
- A choice that does not go with its state is refused, and changes nothing.
- A fault of which no line is left is forgotten. When it comes again, it is new.

## What can be asked

- The faults in a time, by their levels, sources and words: the last seen first, or the most lines, or the newest.
- Those that are resolved or ignored are left out unless somebody asks for them.
- Of each: how many lines in that time, when it first and last came, its sources, and 24 counts that show its course.
- Of one: how its lines divide between sources, levels and parts.
  Its parts are those of its latest 1,000 lines (default).
- Its lines one at a time: the first, the one before, the one after, and the latest.
