# Architecture

## One Worker

- Reflex is one Worker: it takes messages, serves the pages, answers the command-line tool and calls webhooks.
- It runs on Cloudflare, or on any machine with `workerd`:
  [one Worker everywhere](../../adr/0006-one-worker-everywhere.md).
- It is three files. Two of them are a third of it, and are all that it takes to hear a message and to keep a project.
  The third answers all else, with the pages, their typefaces and their scripts in it.
  It is read once somebody asks for that.
  Cloudflare starts Reflex anew all day long and mostly for a message, which waits for no page that way.
- `packages/worker/smoke` proves the second on every change.
  It starts a Reflex in `workerd`, asks it something, and starts it anew.
- A project is there once its makers handed over its [vocabulary](../009-sending/messages.md#the-vocabulary).
  A message for any other is refused and leaves nothing behind, for anybody can think up a name (default).
- Reflex writes down what it refuses or leaves out and why, and never a word or an address of who sent it.
- When the same happens often within a minute, it writes the first ten times down, then the 100th, the 1,000th and on.
  Those tell how many times it was by then, so nobody can fill the log, and nothing goes unseen (default).

## Where an object lives

- A Durable Object lives for good near to whoever asked it first, and a page of all projects waits for the furthest.
- So the object of a new project is asked first by that of the accounts, which every question goes through anyway.
  A pipeline in America that hands over the first vocabulary no longer has its project live there.
- A project from before there were accounts is known by its own name, and lives wherever its first message came from.
  The accounts have it moved near by themselves, once, where Reflex is hosted.
  - Its object hands over all that it keeps, answers nobody meanwhile, and says from then on where it went.
  - A message that still comes to it is handed on. Any other question waits until it is asked of the new one.
  - The former one keeps all of it for 30 days, for whoever has to go back, and then it is empty (default).
  - One with more than 16 MB is not moved, for that much goes in one message (default).
    It is written down, and tried again every hour.

## The rules

- The rules are pure functions in `packages/`, one package for each concept, and none of them knows Cloudflare.
- What is kept of a project is its **ledger**, which asks of its database only what any SQLite can do.
- The Worker is a thin shell around them.

## The page

- `packages/handover` makes the page once, as a model; the text and the HTML are two ways to write that down.
- `packages/page` writes the HTML: whatever is put into it becomes words, so nothing that was sent can be a tag.
- The browser is told to run and show nothing but what comes from this Reflex, and to put it in
  no frame but that of [who is named](../004-interface-design/embedded.md#who-may-frame-it).
- A decision is a form, sent to `/project/number`, `/project/trust` or `/project/autofix`.
  A program sends the same fields.
- A hosted Reflex has the [account](../014-accounts/accounts.md#where-it-is) before each of these: `/mona/harbour/51`.
  These pages leave it out, for all else is the same.
- Each project is a page and a text at its own address, such as `/harbour`.
  So is each of its problems, such as `/harbour/51`, and each fact, such as `/harbour/51/errors`.
  A question about it is sent there, and the script of a page shows it in place.
- An agent never decides there: it has [a way in of its own](../008-tasks/tasks.md#the-way-in-for-agents).
- When somebody last looked is in a cookie of their own browser: two moments, and nothing about who they are.
  Reflex reads them from there and keeps nothing of it.
- What a person decided is written down, with the project and without a name.
  Only the log of a hosted Reflex says [by whom](../013-signing-in/signing-in.md#what-changes-something).

## The data

- Every project has a Durable Object of its own, with its own SQLite database (default).
- Who is signed in, the accounts, and which projects there are stand in one object, apart from every project:
  [one list says who may see what](../../adr/0013-one-list-says-who-may-see-what.md).
- So two projects never share a table, and whoever may see one project sees nothing of another.
- A Durable Object does one thing at a time, so a task cannot be taken twice.

### What is kept

- No message is kept: each is added to the counts below, all of it or nothing.

| Kept                     | For each                               | For how long                            |
| ------------------------ | -------------------------------------- | --------------------------------------- |
| runs, by who caused them | version, place and hour                | for good                                |
| events, by who did them  | event and day                          | for good                                |
| the same until an hour   | event, day and hour in which it came   | 30 days                                 |
| since when it can come   | event                                  | as long as the vocabulary has it        |
| what events are called   | project                                | until there are new names               |
| visitors                 | word and day                           | for good                                |
| what was left out        | kind of word, those beside it, and day | until 30 days after the last            |
| rounds of measuring      | round and measurement                  | for good                                |
| tallies                  | way in and month                       | for good                                |
| messages, how many       | month                                  | for good                                |
| errors                   | problem, version and hour              | 30 days, and after that only how many   |
| what they ran on         | problem, and platform with its version | until 30 days after the last            |
| where they arose         | problem, and line of the makers' code  | until 30 days after the last            |
| on which pages they came | problem, and page of the site          | until 30 days after the last            |
| source maps, no code     | version and packed file                | until 30 days after its last message    |
| problems and tasks       | with all that was done to them         | for good                                |
| reports, with answers    | report, and picture beside it          | a year after the last word, and 90 days |
| points of reporters      | reporter and kind                      | for good, or until they leave           |
| notes                    | note, and signal that it names         | for good                                |
| log lines, at home       | line                                   | 30 days, or as many as it is told       |
| how many lines came      | source, level, fault, minute and hour  | as long as the lines                    |
| faults, with their state | fault                                  | as long as a line of it                 |
| who is signed in         | browser                                | 30 days, or until they sign out         |
| who is in which account  | account and person                     | until they are taken out, or it ends    |
| digests of keys          | account and kind                       | one day after there is a new one        |

- What stays for good goes with the project, 30 days after somebody
  [ended it](../014-accounts/accounts.md#when-it-ends).
- Runs and errors are kept as totals: how many there had been by the end of an hour.
  So a count over any time is one subtraction, however long that time is.
- How often an event had come by each hour is kept as well, so that a day that is running is held against as much of
  another one, and never against all of it.
  Persons, pipelines and agents are apart in it, as they are in the counts of a day.
- A new problem begins an hour of its own: so what ran before its first error can be told from what ran after it.

### When the tables change

- The tables of a project have a number, which stands beside them.
- A Reflex that opens the tables of an older one first makes each change since then, in order: all of them or none.
  It writes down from which number to which they went.
- Nothing that was kept is lost by it, and nobody has to do anything.
- It leaves the tables of a newer Reflex as they are, and says so.
  That project does not answer, and every other one does.
- A change never changes again once it is on `main`, for some tables have had it already.

### While nobody asks

- Cloudflare puts an object to sleep some seconds after the last question, and the next one wakes it.
  So most messages of a quiet project wake it, and what that takes is most of what they take.
- A project that wakes reads its vocabulary once, as it was read when its makers handed it over.
- It makes nothing of the events and the sentences in it before something asks for one of them.
  A vocabulary may have twenty thousand events, and a message tells one or two.
- The pages look up the events that a name stands for, and go through no others to find what a project is there for.

### While a new version comes

- For some seconds after a deploy the object of a project still runs the code before it, while the Worker runs the new one.
  What such an object answers can look right and be wrong.
- A hosted one has its objects renewed at once.
  By itself Cloudflare lets an object that is asked all the time run the former code for five minutes more,
  and for as long no page of it would open.
- So the Worker says with all that it asks which code of the objects came with it.
  An object that runs other code does nothing, and says only that.
  The Worker asks again until both run the same, for up to 25 seconds (default).
- For some 45 seconds a Worker of the former code may still get a request, while the object runs the new one.
  Each says when it was built, so such a Worker does not wait for what never comes.
  It sends whoever asks to the same address, where the next Worker answers.
  A browser asks again by itself after that second, and not two more, for the next Worker is new as often as not.
- A deploy that changed an object was measured second by second. For 46 seconds some Workers were of the former code,
  and for 29 of them one busy object was, so that each page of that project said that its new version was coming.
  No message was lost. An object does not draw the page meanwhile, though it could:
  that is much code for some seconds, a few times a month.
- One project that is late shuts no page that tells of several.
  It is waited for a second and a half there, and its lane says that its new version is being put in place.
  What it is called is the same in any code, so it goes by its own name meanwhile.
- On the page of that project itself, or where no other can be shown, a browser is told after a second and a half
  that a new version is being put in its place.
  It asks again by itself, and shows the page once it is there.
  A page that is open says nothing of it.
- The version is a digest of the code that an object runs.
  A deploy that changes only how a page looks leaves it as it is, and nobody waits.
- A message is taken by the code that is there, for whoever sent it is gone by then.

## A site passes its messages on

- A site has one small address on its own host, which takes what its pages tell.
- It works out the words of a visit, leaves out the IP address, and passes the rest on to Reflex.
- It shows Reflex the key of its account's sites.
  It takes no more from one address than [Reflex does](../009-sending/messages.md#how-much-is-taken).
- So Reflex never sees where a visitor is, and a page talks to nobody but its own site.
- It is one function that runs on any server, called from the site's own code (default):
  [a site](../009-sending/site.md).

## Linked

- A Reflex can read others and show their projects beside its own:
  [it tells them nothing](../../adr/0008-a-reflex-reads-others.md).
- What goes out is a question, or this person's choice about a project of the other one.
- The key it uses allows what this person may do there, and no more (default).
- One that does not answer keeps its last facts on the page, with their time.
- An experiment on 26 December 2026 showed 30 days of one project on this machine beside those of a hosted one.
  One request left the machine, and it held no word about its own project.

## What it is told when it starts

| Name                   | What it holds                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `AT_HOME`              | `yes` on somebody's own machine, `with keys` where their network reaches it                  |
| `REFLEX_LINES_DAYS`    | for how many days one at home keeps [log lines](../011-logs/logs.md#how-long): 30 without it |
| `REFLEX_LINES_GB`      | how much the lines of one project may take: 50 without it                                    |
| `REFLEX_KEY`           | what [whoever runs it](../014-accounts/accounts.md#what-whoever-runs-this-reflex-does) shows |
| `REFLEX_GITHUB_ID`     | the app at GitHub by which [people sign in](../013-signing-in/signing-in.md)                 |
| `REFLEX_GITHUB_SECRET` | the secret of that app                                                                       |
| `REFLEX_PEOPLE`        | the numbers at GitHub of the people who may open an account                                  |
| `REFLEX_OPEN`          | `yes` where everybody may                                                                    |
| `REFLEX_FRAMED_BY`     | the origins of software that may [show a view](../004-interface-design/embedded.md)          |
| `REFLEX_ADDRESS`       | where people reach this Reflex, for the links in what it tells                               |

- Without `REFLEX_ADDRESS` a hosted Reflex tells no listener of a new task, and writes that down each time.

## At home, or hosted

- A Reflex on somebody's own machine is **at home**: nothing that it keeps ever leaves that machine.
- It listens on that machine alone, and so asks nobody who they are (default).
  It answers to that machine's own names only, so that no page of a stranger can lead there (default).
- It keeps whole [log lines](../011-logs/logs.md) as well, for 30 days, so that an agent there can read all that a
  project wrote.
- One **at home with keys** is at home as well: on a machine of the same person, which others on its network reach.
  It keeps whole lines, and nothing of them ever leaves it.
  - It opens to nobody without a key or a sign-in, exactly as a hosted one does, on that network too.
  - It answers over HTTPS alone, by whatever name it is reached.
  - What it counts is for its own pages; it passes nothing on to another Reflex.
- A hosted Reflex refuses them: [whole logs stay at home](../../adr/0011-whole-logs-stay-at-home.md).
- A hosted one opens to [accounts](../014-accounts/accounts.md): to the people in them, and to their keys.
  Without any it opens to nobody (default).
- One that is not told that it is at home is hosted, so forgetting to say so opens nothing (default).
- `packages/worker/wrangler.jsonc` is what one at home is made of, and `hosted.jsonc` beside it one at Cloudflare.
- At Cloudflare the log holds what Reflex writes down, and no line of Cloudflare's own about each request.
  That would hold the IP address of who sent it.
  It adds to each of those lines which address of Reflex was asked for, and nothing of who asked.

## The image

- Reflex at home with keys is an image as well: `ghcr.io/webbertakken/reflex`, for Docker on x86-64.
  [Run the image](../../instructions/run-the-image.md) says how.
- It holds `workerd`, the Worker and what starts them, and runs as nobody (`99:100`, as Unraid numbers it).
- All that it keeps is on one volume, and it writes nowhere else.
  It can be stopped or killed at any moment, and loses nothing that it answered for.
- `workerd` itself answers over HTTPS, so nothing stands before it that could open what it keeps closed.
- It makes a certificate for the host in `REFLEX_ADDRESS` at its first start, for ten years (default).
  One that somebody puts in its place is left alone.
- It does not start without a key of 32 characters or more, or with an address that is not HTTPS (default).
- Every change of `main` makes a new one, once it was tried as its Unraid template runs it.
  It is called `latest`, and by its commit.
- `packages/worker/image` is what it is made of.
  The Worker and its objects have the same names there as in `wrangler.jsonc`, so each can read the data of the other.
