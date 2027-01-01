# Reflex

The language of a system that counts who depends on a project, gathers what goes wrong there, and hands the repair to
agents.

## Language

### Who

**Project**:
What reports to Reflex, such as a command-line tool, a site or a server.
_Avoid_: product, app, service, client

**Place**:
Where a project runs: on somebody's machine, in somebody's browser, on a server of its makers, or on a machine that
holds secrets.
A project may run in several.
_Avoid_: platform, environment

**At home**, **hosted**:
Where a Reflex runs: on somebody's own machine, which nothing that it keeps ever leaves; or where others can reach it.
One at home listens to its own machine alone, or is **at home with keys** and answers its own network.
_Avoid_: local, on-premise, self-hosted

**Repository**:
Where somebody uses a project that is a tool.
It counts as one, however many folders it holds and however often the tool runs there.
_Avoid_: project, which is what is used there; customer

**Core maintainer**:
One of the people who run a project.
Only they see what it reports.
_Avoid_: admin, member

**Agent**:
A program that takes a task from the queue and does it somewhere else.
No agent runs in Reflex.
_Avoid_: bot, worker, runner

### What is told

**Vocabulary**:
All that a project may tell: its events, its steps, its platforms, its ways in and its known sentences.
Whatever is not in it is left out.
_Avoid_: schema, dictionary, configuration

**Left out**:
Not counted, for a word of it is on no list of the vocabulary, while the rest of its message is.
_Avoid_: dropped, rejected, unknown event

**Message**:
What a project tells Reflex in one go.
It is added to the counts, and is not kept.
_Avoid_: payload, beacon, request

**Log line**:
A line that a project wrote about itself, kept whole, and only at home.
It may have several rows, such as a message with its stack.
_Avoid_: log entry, log event

**Source**:
What writes log lines within a project, such as one process.
_Avoid_: system, service, logger

**Level**:
How grave a log line is: `debug`, `info`, `warn` or `error`.
_Avoid_: severity, priority

### What is counted

**Run**:
One run of a tool, one visit to a site, or one request that a server answered.
_Avoid_: session, execution, invocation

**Event**:
Something that happened in a project, told in three words from its vocabulary: a category, an action and a type.
No word of a user is ever among them.
_Avoid_: log, hit

**Name**:
What the makers call one or more events, with a sentence that says what happened and whether more of it is good or bad.
_Avoid_: label, title, display name

**Group**:
Names that answer one question together, with one number for all of it.
_Avoid_: stack, dashboard, section

**Timing**:
How long something takes, known by how often it fell into each of a few ranges.
_Avoid_: duration, latency, p75

**Change**:
What happens more or less often than before, beyond its usual swing.
_Avoid_: anomaly, spike, trend

**Vital**:
The one number that says how much of a project there is: its visitors, its repositories, or its first group of events.
_Avoid_: KPI, key metric, total

**Beat**:
The last 24 hours of a project: how often it ran in each, and how many errors came.
_Avoid_: sparkline, activity

**Health**:
How a project is, in one word: failing, no answer, has errors, quiet again, late, silent, in repair, being renewed, over budget,
new or well.
_Avoid_: status, severity, uptime

**Lane**:
A project on the first page: its health, its vital, its beat, and why it is so.
_Avoid_: card, row, tile

**Harm**:
How bad a problem is for whoever uses the project: how often it came, how many meet it, and whether it goes on.
_Avoid_: severity, priority, impact

**Can wait**:
What asks something of a person and does not go on, so it does not count among what needs them.
_Avoid_: backlog, low priority

**Shared number**:
The number from 1 to 16,384 by which a repository is counted.
Its own machine works it out, it never changes, and thousands of repositories have the same one.
_Avoid_: token, key

**Tally**:
The shared numbers that were seen in one month.
How full it is tells how many repositories there were.
_Avoid_: register, log

**Way in**:
How a project came to run, such as through an action, in a pipeline or at a terminal.
A project names its own; a repository may have several, and still counts as one.
_Avoid_: channel, source

**Visitor**:
A browser that visits a site; one person with two browsers is two visitors.
_Avoid_: user, session

**New**, **returning**, **regained**:
What a visitor is in a day, a week or a month.
Never here before; here in the one just before as well; or here before, but not in the one just before.
_Avoid_: retained, resurrected

**Three months in a row**:
What a visitor or a repository has come when it was seen in this month and in each of the two before it.
_Avoid_: loyal, active

**Folder**:
A place in a repository that the project is run on, such as one package of several.
Folders are counted beside repositories.
_Avoid_: subproject, module

**Onboarded**, **offboarded**:
What a repository is when it starts to use a project, and when it no longer does.
Only their numbers are known, never which repositories they are.
_Avoid_: churned, lost

**Metric**:
A number that is kept over time, after what it was counted from is gone.
_Avoid_: stat, counter

### What is measured

**Measurement**:
A number that the makers take of their own project, such as how long a map takes to open.
_Avoid_: benchmark, metric, test, timing

**Round**:
One go of measuring, at one commit, on one machine.
_Avoid_: run, which is a use of the project; build, job, report

**Budget**:
What the makers allow a measurement to be at most, or at least.
_Avoid_: threshold, limit, target

**Ruler**:
How far a measurement is from its budget, drawn with the budget always in the middle.
_Avoid_: gauge, meter, scale, which is how long something takes for people

**Reference**:
The machine that the budgets were set on.
Every other machine is told as a share of its speed.
_Avoid_: baseline, testbed

### What goes wrong

**Error**:
One thing that went wrong in a project.
_Avoid_: exception, incident

**Step**:
What a run was doing when an error happened: a stage of a tool, or a page of a site.
_Avoid_: phase, route

**Spot**:
Where in the makers' own code an error arose: a file, a line and the version that it is in.
_Avoid_: frame, location

**Known words**:
What the project, or a tool that it runs, wrote in an error, as far as the project recognises it.
Nothing else of an error leaves a machine: every other word is blanked first.
_Avoid_: excerpt, sanitised log

**Blank**:
What stands in a known sentence for a word of somebody else, such as `[file]`,
and in the words of a fault for what changes, such as `<num>`.
It tells what kind of word stood there, and never which.
_Avoid_: placeholder, variable, redaction

**Unknown error**:
An error in which the project recognises nothing; only the step it happened in is told.
_Avoid_: other, uncategorised

**Owner**:
Whose a known sentence is: the project's, or its user's.
_Avoid_: author, blame

**Problem**:
The one cause behind errors that say the same, however many they are.
_Avoid_: issue, incident

**Fault**:
What warnings and errors in log lines have in common when they say the same.
Where errors that were told say it too, it is their problem, and has no name of its own.
_Avoid_: issue, error group

**Proven**:
What a repair is once its version ran so often without the error that chance explains it once in twenty times.
_Avoid_: verified, closed

**Reaction time**:
How long it took from the first error of a problem until the version came out that was proven.
_Avoid_: time to resolution, MTTR

**Solved in**:
The version of a project that holds the repair of a problem.
_Avoid_: closed, fixed

**Report**:
A bug or an idea that a person tells the makers in their own words, and that gets an answer.
_Avoid_: feedback, issue, error, which a program tells

**Reporter**:
Who wrote a report, as the project knows them.
_Avoid_: user, visitor

**Joined**:
Said of a report that goes with a problem or another report, whose answer its reporter reads too.
_Avoid_: duplicate, merged, linked

### What is done about it

**Fact**:
A count within a sentence, which says how it was counted and can be asked after.
_Avoid_: metric, stat, value

**Why**:
What a person asks at a fact, and an agent finds out.
_Avoid_: question, which is what an agent asks a person

**Task**:
A piece of work on the queue: the repair of a problem or of what is measured, or a why.
One agent takes it, does it elsewhere and says how it ended.
_Avoid_: job, ticket

**Settled**, **open**:
How something is known: settled is counted, proven or decided; open is said, expected or waiting.
On a page the one is solid and the other hollow.
_Avoid_: verified, pending

**Said**:
What a person or an agent stated and Reflex did not count.
_Avoid_: claimed, reported

**Note**:
What an agent or a person wrote about their work on a project, kept whole.
It may name the signals that it is about, and is said, never counted.
_Avoid_: entry, comment, log

**Daybook**:
The notes of a project, a day at a time, beside what Reflex counted on that day.
_Avoid_: diary, which is about a person; journal, changelog

**Handover**:
The first page: how each project is, what needs a person, and what went on while they were away.
_Avoid_: dashboard, overview

**Kind of repair**:
What repairs have in common when their errors ask for the same, such as "a picture that is gone".
Trust is given to a kind, never to an agent.
_Avoid_: category, repair type

**Autofix**:
The switch of a project with which each problem goes to an agent by itself, once.
_Avoid_: auto-repair, self-healing

**Queue**:
Where tasks wait until an agent takes them.
_Avoid_: actions queue, backlog, inbox
