# Tasks

## What a task is

- The repair of a problem, or a **why**: what a person asked at a fact, for an agent to find out.
  Looking into a [fault](../011-logs/faults.md) is a why as well, which a repair can end.
  [A measurement](../015-measurements/measurements.md#a-task-at-a-measurement) has a why, or a repair of its own.
- A why keeps what the fact said when it was asked, for the count goes on (default).
- Or it is what somebody [reported](../016-reports/reports.md#whose-turn-it-is), which ends in words to them.

## Onto the queue

- A core maintainer puts a problem on the queue with one press on its page.
- They ask why at a fact with one press as well.
  A fact has one why at a time, and can be asked again once that is answered (default).
- With [autofix](#autofix) each problem goes there by itself.
  Without it only a kind of repair that earned that does: [trust](#trust).
- No agent puts one there by itself (default).
- They can take it back until an agent has it, or once that gave no sign for an hour.
- [Whoever listens](#whoever-listens) is told by webhook.

## Autofix

- A person turns it on or off for a project, and it is off until they do (default).
- While it is on each problem goes onto the queue as soon as its first error came:
  [it is a decision of its own](../../adr/0016-autofix-sends-every-problem-once.md).
- It goes once, however many errors it has. A log line, a fault and what the makers call bad never go by themselves.
- An unknown error goes as well, and so does what is over its budget. An error of a user of the project does not.
- Whoever turns it on sends those that are open already too, the oldest first.
- What [stopped](../007-problems/problems.md#what-stopped) stays: it closes by itself, or a person is asked whether it
  is over.
  It goes once an error of it comes again, within the hour (default).
- What a person decided about stays with them: closed, only counted, or taken back from the queue.
  So does a repair that did not hold, and what an agent gave back stays on the queue (default).
- At most 30 go in 24 hours from one project, and the others follow within the hour that there is room (default).
  Anybody can send an error, and without a limit a stranger could start an agent for each step and sentence.
- Whoever turns it off leaves on the queue what is there (default).

## Something bad

What the makers of a project call bad is no error, so nothing of it can be repaired and proven.
Once it [needs a decision](../006-counting/pulse.md#what-needs-a-decision) a person chooses:

- **Find out why**: an agent looks into it, as at any other fact. It asks nothing until the answer is there.
  Then it needs a person again, with that answer, for somebody has to say what becomes of it.
- **It is known, leave it**: it asks nothing any more, and is still counted.
  How often it came in the 24 hours until then is kept, and it asks again once it comes twice as often (default).
- Whoever asks why leaves it no longer, and to leave it can be taken back at its fact.

## Whoever listens

- An [account](../014-accounts/accounts.md#who-listens) of a hosted Reflex names one address, and that is told of each
  new task, once: a repair or a why, put there by a person, by autofix or by trust.
  That can start an agent, or pass it on to whatever does.
- It tells what is asked and where, and no more: `task`, what it `asks`, what it `says`, and its `link`.
  Whoever wants to know more asks Reflex, with its key.
- It is sent as [Standard Webhooks](https://www.standardwebhooks.com) has it, signed with a secret of both (default).
  Its type is `task.new`, and a task told twice has the same `webhook-id`.
- Any answer from 200 to 299 is a yes, within ten seconds; a redirect is not followed.
  Without a yes it is told again after a minute, then ever later, and at last once an hour (default).
  That ends when an agent has taken the task, or a person took it back.
- A task that an agent gave back is not new, so it is not told again (default).
- Whoever begins to listen hears of all that waits, with the next new task (default).
- Who listens is asked again before each task, and 20 are told at once: the rest follows right after (default).
- The address has HTTPS.
- Only a hosted Reflex tells anybody: at home nothing leaves the machine.
  Whoever is on that machine waits with `reflex list --wait` instead (default).

## Off the queue

- An agent assigns itself a task with [the command-line tool](../012-command-line/commands.md).
  How it goes on from there is [an instruction set](../../instructions/do-a-task.md), and so is
  [setting up what starts it](../../instructions/set-up-agents.md).
- One agent holds a task at a time.
- It works wherever it runs, and Reflex knows only what it reports.
- It can ask a person one question at a time, with two or three choices and its own pick (default).
  It keeps the task meanwhile, and no sign of life is asked of it until a person has chosen.
  A person can change that choice, or take it back, until the agent has heard it.
- After an hour without a sign of life another agent may take the task, or a person takes it back (default).
  Until somebody does it is still the first one's, so an agent that is only slow loses nothing.
- Two agents never go by the same name, for both would have the task (default).
- Saying the same thing twice changes nothing, for a connection can break before the answer comes (default).
- What an agent writes has at most 4,000 characters, and a choice at most 80 (default).
- A person can have a problem that is only counted repaired after all, or let it ask again.
- All that was said and chosen stays with the task, so the next agent knows it and nobody is asked twice (default).

## The way in for agents

- Everything of an agent goes through the queue, and everything of a person through a page.
  So Reflex never takes what the one did for what the other did.
- `/queue` lists what is open in all projects that this key opens, and `/harbour/queue` in one of them.
  First what an agent can take: repairs by what waiting costs, and then whys; after that what others have (default).
  It is a 202 for as long as nothing can be taken.
  It names 20 of each, and counts the rest (default). What an agent has stands there with the name of that agent.
- A task goes by the address of what it is about: `harbour/51` for a repair, `harbour/51/errors` for a why,
  `harbour/errors/12` for a fault, and `tram/measured/opening-city-map` for a measurement.
  A hosted Reflex has the account before that, as in `mona/harbour/51`.
  Its page has a text with all that an agent needs to begin.
- An agent speaks to `/harbour/queue/51`, in JSON: its own name as `agent`, and what it `does`.

| `does`      | with                          | what it says                                      |
| ----------- | ----------------------------- | ------------------------------------------------- |
| `take`      |                               | it has the task from now on                       |
| `alive`     |                               | it is still at work                               |
| `ask`       | `words`, `choices` and `pick` | it needs a person to choose; `pick` counts from 0 |
| `done`      | `version`, `found`, `noticed` | which version holds the repair, of a fault too    |
| `answer`    | `words`                       | why the fact is as it is                          |
| `give back` | `why`                         | it does not go on, and why                        |

- The answer says in words how the task stands now, and what a person chose.
  It is a 202 for as long as a question waits for a person, a 409 when nothing changed, and a 200 otherwise.
- The name of an agent has 1 to 60 letters, digits, dots, dashes and underscores (default).
- An agent has the same key as the makers, so only its own honesty keeps it from deciding as a person (default).
- No project is called `queue` (default).

## How a task ends

- The agent resolves it, and names the version that holds the repair; Reflex then proves it.
- With it the agent may say what was wrong, as `found`, and what somebody could not do because of it, as `noticed`.
  `noticed` goes on after "Somebody", as in `could not open a room`, and holds no number of people: those are counted.
  Both stay with the task when it names another version, and neither tells something about a person.
- That is best the version that runs, as the project itself tells it: Reflex knows the order of commits only by when it
  heard of each.
  When nobody told it of that version yet, and another one came out since the agent took the task,
  the answer names that other one, for it may have the repair as well.
- The same agent can name another version, until Reflex found the repair proven or saw that it does not hold (default).
- Or it answers the why, and the answer stands at the fact where it was asked.
  An answer is said and not counted, so it is hollow wherever it stands.
- A report ends with `done` or `decline`, and both need words to its reporter, or with `join`, once it goes with
  a problem or another report. A repair of what people wrote about needs words to them as well.
  Its agent can name another version for the same words, and say more with other words.
- Or it gives the task back and says why (default).

## Trust

- It is for a project without [autofix](#autofix). With that no kind asks for it, and what held is still counted.
- Trust is given to a **kind of repair**, never to an agent:
  [it is earned](../../adr/0010-trust-is-earned-by-a-kind-of-repair.md).
- Each known sentence names its kind, such as "a picture that is gone".
  A sentence that names none is a kind of its own (default).
- Once five repairs of a kind in a row were proven, the page asks whether the next may go without a person.
  It asks once: after a no it keeps quiet, until one does not hold and five more are proven (default).
- A yes counts for that kind alone, and for at most 3 tasks a day; a fourth waits for a person.
  A day is any 24 hours, so no night brings more than three (default).
- A repair of that kind that does not hold takes the yes back, and the counting begins again (default).
- A repair whose errors stayed away for an hour or more before it was out is no reason for trust, when it is proven.
  They may have stopped by themselves, so it is not counted, and the counting goes on after it (default).
  Where they once stayed away for as long and came back, it counts as any other.
- A person can take the yes back, or give it after a no, at any time (default).
  Undo makes the question stand again.
- An unknown error has no kind, so without autofix it always waits for a person (default).
- What went by itself stands on the page like everything else, and says that it did.
