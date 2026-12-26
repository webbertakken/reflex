# Reflex

The language of a system that counts who depends on a product, gathers what goes wrong there, and hands the repair to
agents.

## Language

### Who

**Product**:
The software that reports to Reflex, such as a command-line tool.
_Avoid_: app, service, client

**Place**:
Where a product runs: on somebody's machine, in somebody's browser, on a server of its makers, or on a machine that
holds secrets.
A product may run in several.
_Avoid_: platform, environment

**Project**:
A repository in which a product is used: one project, however many folders it holds and however often it runs.
_Avoid_: account, customer

**Core maintainer**:
One of the people who run a product.
Only they see what it reports.
_Avoid_: admin, member

**Agent**:
A program that takes a task from the queue and does it somewhere else.
No agent runs in Reflex.
_Avoid_: bot, worker, runner

### What is counted

**Event**:
Something that happened in a product, told in three words from the product's own list: a category, an action and a type.
No word of a user is ever among them.
_Avoid_: log, hit

**Shared number**:
The number from 1 to 16,384 by which a project is counted.
The project's own machine works it out, it never changes, and thousands of repositories have the same one.
_Avoid_: token, key

**Tally**:
The shared numbers that were seen in one month.
How full it is tells how many projects there were.
_Avoid_: register, log

**Way in**:
How a product came to run, such as through an action, in a pipeline or at a terminal.
A product names its own; a project may have several, and is still one project.
_Avoid_: channel, source

**Folder**:
A place in a project that the product is run on, such as one package of several.
Folders are counted beside projects.
_Avoid_: subproject, module

**Onboarded**, **offboarded**:
What a project is when it starts to use a product, and when it no longer does.
Only their numbers are known, never which projects they are.
_Avoid_: churned, lost

**Metric**:
A number that is kept over time, after what it was counted from is gone.
_Avoid_: stat, counter

### What goes wrong

**Error**:
One thing that went wrong in a product.
_Avoid_: exception, incident

**Known words**:
What the product, or a tool that it runs, wrote in an error, as far as the product recognises it.
Nothing else of an error leaves a machine: every other word is blanked first.
_Avoid_: excerpt, sanitised log

**Unknown error**:
An error in which the product recognises nothing; only the step it happened in is told.
_Avoid_: other, uncategorised

**Owner**:
Whose a known sentence is: the product's, or its user's.
_Avoid_: author, blame

**Problem**:
The one cause behind errors that say the same, however many they are.
_Avoid_: issue, incident

**Solved in**:
The version of a product that holds the repair of a problem.
_Avoid_: closed, fixed

### What is done about it

**Task**:
A piece of work on the queue, such as the repair of a problem.
One agent takes it, does it elsewhere and says how it ended.
_Avoid_: job, ticket

**Queue**:
Where tasks wait until an agent takes them.
_Avoid_: actions queue, backlog, inbox
