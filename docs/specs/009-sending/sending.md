# Sending

## Who is asked

- In a pipeline a project sends, unless that is turned off.
- At a terminal it asks once and remembers the answer; until then it sends nothing.
- Where there is no pipeline and nobody to ask, it sends nothing (default).
- [A program with a window](program.md#who-is-asked) may tell its owner instead of asking, and send at once.
- What a test starts sends nothing (default).
- [A tool](tool.md#who-is-asked) has these rules in the order in which they decide.

- In a browser nobody is asked, because nobody is told apart: [visitors](../006-counting/visitors.md).
- On a machine that holds secrets nobody is asked, because nothing leaves it.

## The switch

- One switch turns everything off, counts and errors alike.
- It is `REFLEX_TELEMETRY=0` in the environment, or `--no-telemetry` on a command.
- `DO_NOT_TRACK=1` turns it off as well (default).
- On a site it stands where the site says what it counts (default).

## What is said

- The log of a pipeline says in one line what is sent, and how to turn it off (default).
- A project can print exactly what it would send, instead of sending it (default).

## Never in the way

- Sending never fails a run, and never makes one wait (default).
