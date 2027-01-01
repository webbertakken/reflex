# The command-line tool

`reflex` gives an agent all that a page gives a person, and a way to take work from [the queue](../008-tasks/tasks.md).
It comes in [the package](../009-sending/package.md), and works nothing out: it passes on what Reflex says.

## What it can do

| Command                                          | What it does                                                    |
| ------------------------------------------------ | --------------------------------------------------------------- |
| `reflex list [project]`                          | what is on the queue: first what can be taken                   |
| `reflex show [address]`                          | the text of a page; without an address that of the first page   |
| `reflex find <words>`                            | the projects, problems and events with these words              |
| `reflex take <address>`                          | takes a task, and shows all that is known of it                 |
| `reflex alive <address>`                         | gives a sign of life, and tells what a person chose             |
| `reflex ask <address> <words> --choice <words>`  | asks a person to choose between two or three                    |
| `reflex done <address> <version>`                | says which version holds the repair                             |
| `… [--found <words>] [--noticed <words>]`        | and what was wrong, and what somebody could not do              |
| `reflex answer <address> <words>`                | answers a why                                                   |
| `reflex picture <address> <file>`                | the picture that somebody reported with, in a file              |
| `reflex done <address> <version> --tell <words>` | ends a report: what its reporter reads once that version is out |
| `… [--points <1 to 3>] [--picture <file>]`       | and what it earns them, and how it looks now                    |
| `reflex decline <address> --tell <words>`        | ends a report when it will not be done, with the reason         |
| `reflex join <address> <other> [--new]`          | lets a report go with a problem, or with another report         |
| `reflex back <address> <words>`                  | gives a task back, and says why                                 |
| `reflex work <project> -- <agent>`               | starts an agent for each task                                   |
| `reflex why <address>`                           | asks why a fact is as it is, for the person whom it works for   |
| `reflex vocabulary <project> <file>`             | hands over all that a project may tell                          |
| `reflex names <project> <file>`                  | hands over what its events are called, their groups and timings |
| `reflex face <project> <name> [<picture>]`       | says what people call a project, and hands over its picture     |
| `reflex measured <project> <file>`               | sends what the makers measured, with its commit                 |
| `reflex note <project> <words>`                  | writes a note into the daybook                                  |
| `… [--title <words>] [--kind <kind>]`            | and what it is called, and whether it is a lesson, an idea …    |
| `… [--about <address>]`                          | and which problem, event or version it is about                 |
| `reflex note <its address> --about <address>`    | says that later; `--undo` takes it back within the hour         |
| `reflex maps <project> <version> <folder>`       | hands over the source maps of a site, without its code          |

- An address is what a text calls a thing by, such as `mona/harbour/51/errors`, or the link to its page.
  At home there is no account in it: `harbour/51/errors`.
- With `-` in the place of the words it reads them from what is piped in.
- The first `--choice` is what the agent itself would do.
- `ask --wait` ends once a person chose. Told again it goes on waiting, for the same question asked twice is one.
- `list --wait` ends once something can be taken, and says nothing until then.
- Both ask every 15 seconds, and bear it when Reflex is away for a while (default).

## Work that starts by itself

`reflex work harbour -- claude -p` starts the agent of whoever runs it for each task of a project.
Reflex itself still [runs no agent](../../adr/0001-the-platform-runs-no-agents.md): this runs where they want it.

- Before its first task it asks the agent for one word.
  When that does not work, as for one that is not signed in, it ends and has taken nothing.
- It takes the task first, so an agent that would be refused is never started.
- The agent is a program with its own options, and gets [its brief](../../instructions/do-a-task.md) as one last word.
  No shell reads that, and the steps are in it, for an agent may not be allowed to open a link.
- It has `REFLEX_AGENT` and `REFLEX_TASK` in its environment, and all that the command itself has.
- One agent runs at a time (default).
- It gives a sign of life every five minutes for as long as the agent runs.
- An agent that asks a person something can end.
  The command goes on with other tasks, and starts it again under the same name once somebody chose.
- An agent that ends without saying how its task stands is started again.
  After three times the task is given back and the command ends with 1, for then the agent itself is what is wrong
  (default).
- A task that was given back starts nothing, or it would start agents for ever.
- At most ten agents are started in any 24 hours, `--a-day`, and each runs for two hours at most, `--hours` (default).
- It can be stopped at any moment, and its agent ends with it.
  What it knows of its tasks is gone then.
  A task that was in hand as it was stopped is free again after an hour.
- It asks the queue for `application/json`: a list of what can be taken, each with `task`, `asks` and `isGivenBack`.

## Who it speaks for

- `take`, `alive`, `ask`, `done`, `answer` and `back` need the name of the agent: `--as mender-7f3a`, or `REFLEX_AGENT`.
  Without one it does nothing and makes one up to go on with, for two sessions of one name would have the same task.
- `maps` waits for the next minute when Reflex says that it asked too much, and goes on.
- `vocabulary`, `names` and `maps` are what the makers do before a version comes out, so they need no agent.
  The folder is what the site shows at its root, so each file has the path that a browser knows it by.
- `measured` sends [a round](../015-measurements/measurements.md#how-it-comes-in).
  A workflow does so each time that it measures.
- `note` needs no name of an agent, and says it where there is one.
- `why` is what a person asks, so no agent does it by itself.
  All else that a person decides is on a page alone.

## Where it asks

- `REFLEX_URL` is where Reflex runs; without it that is `http://localhost:8787`, on the same machine.
- A hosted Reflex asks for the key of the makers of an [account](../014-accounts/accounts.md#its-keys): `REFLEX_KEY`.
  It is never a word on the command line.
- When nobody answers and `REFLEX_URL` is not set, it says how somebody
  [opens a Reflex](../../instructions/open-a-reflex.md).
- The link of another Reflex is refused, so that a key never goes where it does not belong.

## How it ends

- What Reflex says goes to the output, and why something did not work to the errors.
- `reflex --version` says which version of the command it is.
  Beside anything else it is wrong, or `done harbour/51 --version 1.0.5` would end with 0 and have done nothing.
- It ends with 0 when it was done, with 1 when Reflex refused it or did not answer, and with 2 when the command is wrong.
