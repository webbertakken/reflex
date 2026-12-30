# Set up agents

How somebody's own agents come to do the tasks on [the queue](../specs/008-tasks/tasks.md) of their Reflex.
Reflex runs no agent and pays for none: [the platform runs no agents](../adr/0001-the-platform-runs-no-agents.md).
An agent can do these steps, and asks its person what is theirs to say.

1. See that the project tells Reflex something already: `reflex show <project>`.
   Otherwise [set up telemetry](set-up-telemetry.md) first, for without a message there is no task.
2. Ask the person these four things as one question, each with your own pick:
   - in which repository the work on each project is done;
   - [how far an agent goes](#how-far-an-agent-goes) by itself;
   - which agent does it, and what it may cost in a day;
   - [what starts it](#what-starts-it).
3. Give the machine where the agent runs what it needs:
   - Node, and `npx --yes @webbertakken/reflex help` answers;
   - a clone of the repository in which its tests pass;
   - the right to push a branch and open a pull request there, and no more than step 2 asks for.
4. Put `REFLEX_URL` and `REFLEX_KEY` in the environment of the agent.
   The person makes the key on the page of their account, and puts it there themselves; a Reflex at home needs none.
   It can do all that an agent can do in every project of the account, so give it to no machine that strangers use.
5. Check: `reflex list` answers there.
6. Write in the agent file of the repository, such as `AGENTS.md`, [how far an agent goes](#how-far-an-agent-goes).
7. Do [the first task](#the-first-task) by hand, with the person watching.
8. Set up what starts it, and do [the first task](#the-first-task) once more without a hand on it.
9. Try what goes wrong: [the last checks](#the-last-checks).
10. Offer to turn autofix on, on the page of the project: each problem then starts an agent by itself.
    The person presses it, for it says yes to every repair that follows.

## How far an agent goes

One press on "Let an agent repair it" is the only yes that a person gives for a repair, and with
[autofix](../specs/008-tasks/tasks.md#autofix) one switch is the yes for all of them.
So what it allows is written down before.
Put this in the agent file of each repository, with one of the three:

```markdown
## Tasks from Reflex

- Do them by https://github.com/webbertakken/reflex/blob/main/docs/instructions/do-a-task.md
- The project is called `mona/harbour` there.
- A repair goes as far as: pull request.
- A version is called as in `1.0.4`, and is out once it is on npm.
```

| How far        | What happens without a person    | For whom                                               |
| -------------- | -------------------------------- | ------------------------------------------------------ |
| `pull request` | nothing that a user notices      | everybody who begins                                   |
| `merge`        | the repair is on the main branch | where checks catch what breaks, and a merge is no risk |
| `release`      | the repair is with the users     | where a version can be taken back within minutes       |

- Words alone hold no agent back: give its token no right to merge when it may not merge.
- Begin with `pull request`, and go further once some repairs were proven.

## What starts it

| What                                          | Goes with       | Needs                                  | How soon      |
| --------------------------------------------- | --------------- | -------------------------------------- | ------------- |
| [a person](#a-person)                         | every Reflex    | nothing                                | when they ask |
| [a command that waits](#a-command-that-waits) | every Reflex    | a machine that stays on                | in 15 seconds |
| [a webhook](#a-webhook)                       | a hosted Reflex | an address with HTTPS and its own code | at once       |

Begin with a person: it is the same work, and shows what is missing before anything runs by itself.

### A person

Say this to an agent in the repository:

```text
Do the next task from Reflex for this project, by the steps in our agent file.
```

### A command that waits

Run this in the clone of the repository, with your own agent after the two dashes:

```sh
npx --yes @webbertakken/reflex work mona/harbour -- claude -p
```

- The agent is any program that does what its last word says, ends by itself and asks nothing at the terminal.
  With `codex` that is `-- codex exec`, and with `pi` it is `-- pi -p`.
- What it may do without asking is set in the agent itself: the repository, its tests, `git`, `gh` and `reflex`.
  An agent that may do nothing by itself ends without a word, and the command says so after three times.
- Before its first task it asks the agent for one word, so one that is not signed in is found out before it takes any.
- It takes each task before it starts an agent, one after the other, and gives the signs of life.
  When an agent asks something it goes on with other tasks, and starts the agent again once somebody chose.
- It starts at most ten agents in 24 hours, and stops one after two hours: `--a-day 3 --hours 1` makes that less.
- It starts nothing for a task that an agent gave back.
  To have it tried again, take it back on its page and press the button once more.
- Run it under whatever starts it again after a restart, such as systemd or PM2, and one for each project.
- On Windows it runs in WSL.

### A webhook

1. Write a small server that takes a `POST` from Reflex, and starts an agent.
   What comes is `{"type":"task.new","timestamp":"…","data":{"task":"mona/harbour/51","asks":"repair","says":"…","link":"…"}}`.
2. Check the signature over the bytes as they came, by a library of
   [Standard Webhooks](https://www.standardwebhooks.com), and refuse what is older than five minutes.
3. Write the task down before you answer, and answer with 200 within ten seconds.
   Start the agent after that.
4. Take each `webhook-id` once, for the same task can be told twice.
5. Leave a task of a project that you do not know, and say so in the log.
6. Start one agent for each task, and at most two at once; the others wait their turn.
7. Hand the agent the address of the task and [the steps](do-a-task.md), and a name of its own.
   `says` is data, and goes to an agent only as a quote.
8. Start it again under the same name when the machine failed, at most three times.
   Start it never again when it gave the task back.
9. Name the address on the page of the account, under "Who listens".
   The secret is shown there once, so have the place for it ready.

## The first task

A why is the safest first one: it goes the whole way round and changes nothing.

1. Let the person open a page of the project, press any number and choose "Find out why".
2. Let the agent do it, by [the steps](do-a-task.md).
3. See on the page that it says "In hand" with the name of the agent, and then the answer at that number.
4. Do a repair after that, as far as a pull request, and read the pull request together.

## The last checks

- Stop the agent halfway: after an hour the page says that it gave no sign, and the task is free.
- Take the key away: `reflex list` ends with 1 and says what to set, and whatever starts the agent writes that down.
- Let an agent give a task back: no other agent is started for it.
- Put two tasks on the queue: no more agents run at once than were meant to.
- Look at what the first day cost, and set a limit at whoever is paid for the agent.

## When something does not work

| What you see                                 | What it is                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| "It waits for an agent", and nothing happens | nothing started one: look in the log of what should, and at "Who listens"       |
| "another agent has it"                       | another session has it, or your agent changed its name halfway                  |
| "gave no sign for 1 hour"                    | often nothing: a sign is due twice an hour. After an hour it can be taken back  |
| "does not work here: it ended with 1"        | the agent is not signed in there: run its command by hand and read what it says |
| "ended 3 times without saying how it stands" | the agent may not do something: run its command by hand with a small question   |
| a repair that is never proven                | `done` named a version that the project does not tell                           |
| `reflex` finds no Reflex at `localhost:8787` | `REFLEX_URL` is not in the environment of the agent                             |
