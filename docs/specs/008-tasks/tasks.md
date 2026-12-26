# Tasks

## What a task is

- The repair of a problem, or a question that a person asked at a fact: find out why.

## Onto the queue

- A core maintainer puts a problem on the queue with one press on its page.
- Nothing else does: no rule and no agent (default).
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
