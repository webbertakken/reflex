# A tool

How a command-line tool tells Reflex of its runs, with one call by its makers.

- It comes in by `/tool` of [the package](package.md), in Node and in Bun.
- It still works when the makers pack their tool into one file.

## What needs no words

- A tool names its commands, and all of this is told without another word from its makers:

| What                         | How                                                                |
| ---------------------------- | ------------------------------------------------------------------ |
| runs                         | one for each time that it is started                               |
| repositories                 | the [shared number](../006-counting/counting.md) of the repository |
| ways in                      | `terminal` or `pipeline`                                           |
| who caused it                | a person, a pipeline or an agent                                   |
| the command                  | the event `run command`, with the command as it is listed          |
| how it ended                 | the event `run end`, with `well` or `badly`, by its exit code      |
| errors that nothing caught   | their command, and the system and the runtime that it ran on       |
| the sentences of most errors | what JavaScript, Node and the system say, after the tool's own     |

- `ToolVocabulary.of({ commands })` writes the vocabulary that has all of it, for the tool and for Reflex alike.
  Whatever the makers say themselves takes the place of that answer: `ways`, `platforms`.
  Their own `steps`, `events` and `sentences` come beside it.
- A command is one or more words, such as `build` or `remote add`.
  The longest that the arguments begin with is told, and no other argument ever is.
- A run without a listed command has no such event, and its errors have the step `run`.
- Each way in expects 100 repositories, until the makers say how many (default).

## What the makers call

- `tellReflex` is called once, at the start, with the address of the project at Reflex, its version and its vocabulary.
  It is waited for, because it may have to [ask](#who-is-asked).
- It gives back `event`, `error`, `step` and `folder`, and `isOn` and `turn` for a command that is the switch.
- `step` says what the run does from then on, so that an error is told with it.
- `folder` says on which folder of the repository it runs, and only a shared number of that is told.
- `asks: false` keeps it from asking, for a command that is the switch or that a script reads.
- A tool with ways in of its own says which one this run came by.
- A tool without a version, such as one that its makers run from the source, tells nothing.

## Who is asked

The first of these that fits decides, by the rules of [sending](sending.md):

| When                                                    | It is told  |
| ------------------------------------------------------- | ----------- |
| the switch is off                                       | no          |
| `REFLEX_TELEMETRY=1`                                    | yes         |
| a test started it                                       | no          |
| it runs in a pipeline                                   | yes         |
| somebody answered on this machine before                | as they did |
| a person is at a terminal, and can read and write there | it asks     |
| anything else, such as an agent where nobody answered   | no          |

- It asks on the error output, so that what the tool writes stays as it was.
- It says there how somebody sees all that would be sent.
- Only `y` or `yes` is a yes, and an empty line is a no.
  Both are remembered, for each project by itself, in `reflex/<project>` of the user's own settings folder.
- Nothing is remembered when somebody breaks off without an answer.

## The address of a repository

- The shared number is worked out from the address of `origin`, as git gives it.
  Where there is no git, a pipeline of GitHub or GitLab says it.
  A short word that somebody made git understand is written out.
- Its host, owner and name are taken, in small letters, without a scheme, a user, a port or `.git` at the end.
  So a person with `git@` and a pipeline with `https://` count as one repository.
- GitHub, GitLab, Bitbucket and Azure have more hosts than one for the same repository, such as `ssh.github.com`.
  Each becomes the address of the web, and so does what people with two accounts write, as `github.com-work`.
- A folder is that address with the path of the folder behind it, in small letters as well.
- A fork, a mirror and a repository that got another name or owner have another address, so each counts by itself.
- This is fixed for good, as the number itself is: `packages/counting/src/repository.test.ts` holds what must come out.
- Outside of a repository, or in one that has no address on a network, no number is told.

## How it is sent

- All of a run goes together, in one message, as the tool ends.
  That goes for `process.exit` and for an error that nothing caught as well.
- A small process of its own sends it, so the tool ends when it would have ended.
  It gives Reflex five seconds to answer.
- All of it makes a run some 35 ms longer, and some 15 ms when nothing is told: measured with Node 26 on Linux.
- A container ends with its first process, and a service with its main one. Either takes every other process along.
  So a tool that is the first process, or was started by it, waits until it is sent, for two seconds at most (default).
  One that such a process started by way of another program is sent only if the container goes on a moment longer.
- A run tells at most 100 events and 100 errors, and the same error in one step once.
- It never throws, and shows nothing when Reflex is away.
- `REFLEX_TELEMETRY=print` writes on the error output what would be sent, and sends nothing.

## What is not told

- A run that a signal ends, such as Ctrl+C, unless the tool hears that signal itself and ends by its own hand.
  To hear it, the package would have to change how the tool ends.
- In Bun: an error in a promise that nobody waited for.
- A tool that Node packed into a program of its own, for there is no runtime beside it that could send.
