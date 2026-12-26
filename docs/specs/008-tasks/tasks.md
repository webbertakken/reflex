# Tasks

## What a task is

- The repair of a problem, or a question that a person asked at a fact: find out why.

## Onto the queue

- A core maintainer puts a problem on the queue with one press on its page.
- A kind of repair that earned it goes there by itself: [trust](#trust).
- No agent puts one there (default).
- They can take it back until an agent has it.
- Whoever listens is told by webhook.

## Off the queue

- An agent assigns itself a task with the command-line tool.
- One agent holds a task at a time.
- It works wherever it runs, and Reflex knows only what it reports.
- It can ask a person one question, with at most three choices and its own pick, and keeps the task meanwhile (default).

## How a task ends

- The agent resolves it, and names the version that holds the repair; Reflex then proves it.
- Or it answers the question, and the answer stands at the fact where it was asked.
- Or it gives the task back and says why (default).

## Trust

- Trust is given to a **kind of repair**, never to an agent:
  [it is earned](../../adr/0010-trust-is-earned-by-a-kind-of-repair.md).
- Each known sentence names its kind, such as "a picture that is gone".
  A sentence that names none is a kind of its own (default).
- Once five repairs of a kind in a row were proven, the page asks whether the next may go without a person.
- A yes counts for that kind alone, and for at most 3 tasks a day; a fourth waits for a person.
- A repair of that kind that does not hold takes the yes back, and the counting begins again (default).
- A person can take it back at any time (default).
- An unknown error has no kind, so it always waits for a person (default).
- What went by itself stands on the page like everything else, and says that it did.
