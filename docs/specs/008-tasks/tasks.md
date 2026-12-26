# Tasks

## Onto the queue

- A core maintainer puts a problem on the queue with one press on its page.
- Nothing else does: no rule and no agent (default).
- Whoever listens is told by webhook.

## Off the queue

- An agent assigns itself a task with the command-line tool.
- One agent holds a task at a time.
- It works wherever it runs, and Reflex knows only what it reports.

## How a task ends

- The agent resolves it, and names the version that holds the repair.
- Or it gives the task back and says why (default).
