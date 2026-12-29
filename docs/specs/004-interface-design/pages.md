# Pages

## All projects on one page

- One page shows every project of its reader's [accounts](../014-accounts/accounts.md), wherever it runs.
  So does the text of that page.
- A project on somebody's own machine is on that machine's page only:
  [linked](../003-system-architecture/architecture.md#linked).
- A small house behind its name says that it never leaves.

## The first page is the handover

1. **The first sentence**: how many things need this person; the line under it counts what went on without them.
2. **Decide**: the first thing is open, and the others are one sentence each, with their evidence.
3. **Check**: a repair that did not hold.
4. **Look**: what was answered, what was proven, what is being proven, and what an agent has.
5. **Who uses it**: every project, with who came back and who came three months in a row.

- They stand in this order from top to bottom, on one page without tabs.
- Decide and Check have three columns: the project, the words and the evidence.
- Look and Who uses it stand side by side under them.
- A part with nothing in it is not there, so the page gets shorter as things go well.
  Who uses it always stands, in the same order.
- Within a part the first is what waiting costs most: the errors that come of it in an hour.
- Decide holds four things, Check two and Look four (default).
  One row under them says how many more there are at which project, and leads to the same part of its page.
- Problems without an error in the last 30 days are in no list, for nothing is left to go by (default).
  Their own page stays, and find leads to it.
- Deciding one thing opens the next, so all of them can be gone through by key (default).
- Whoever has no project yet finds [the page of their account](../014-accounts/accounts.md#its-page) in its place,
  which says how the first one begins.

## The page of a problem

A problem has a page at its own address, such as `/harbour/51`, and its number leads there from anywhere.
It is for who wants to judge it, and for the agent that repairs it.

1. **The [state](parts.md#the-state)**: one word on a colour, with what broke, what happens without this person,
   and the same choices as on the first page.
   One that is only counted can be repaired after all, or ask again.
2. **How bad**: the number of errors, [the dots](parts.md#the-dots),
   [whether it grows](parts.md#whether-it-grows) and in how many runs it comes.
3. **The way on**: an icon and a word for each part below, which leads there.
4. **Where it ran**: its step and its place, and the errors on each platform.
5. **In which versions**: the errors and the runs of each version, and when it came out.
6. **What the error said**: its known words.
7. **Where in the code**: the [lines](../007-problems/spots.md) of the makers with the most errors, and their versions.
8. **On which pages**: the ten [pages](../007-problems/problems.md#one-problem) of a site with the most errors.
   Below them it says how many more pages had any.
9. **What was asked**: each why at its facts, with its answer.
10. **What was done**: every act of a person, an agent and Reflex, the last one first, each with its time.

- Of one that waits for a go, the first three can be seen without scrolling, on a phone of 844 px high as well.
- From 900 px on the state fills the left half and stays there, and the rest stands beside it.
- The text has the same facts, and names each hour in which errors came or were missed.
  It begins with what a repair needs: the code, the pages and the hours.
- Later is not among its choices, for there is no next thing here.

- An error of its user has this page too, and says that nobody here is asked to repair it.
- A part with nothing in it is not there.
- It holds when an agent that takes the task needs no other page to begin.

## The page of a project

A project has a page at its own address, such as `/harbour`, and its row under Who uses it leads there.
It is for who wonders whether people stay, and for who wants all of its problems together.

1. **The first sentence**: which share of a month's users came back in the next, for the last whole month.
   The line under it says how many things of this project need this person, and leads to them.
2. **The months**: the last four whole ones as [columns](parts.md#the-months), and up to twelve as a table.
3. **Decide**, **Check** and **Look**: as on the first page, of this project alone and with more of each.
   Decide holds twelve things, Check six and Look twelve, and none is open at first (default).
   Look goes back 30 days, for whoever comes here wants more than what is new (default).
4. **Only counted**: the errors that a person chose to only count, and those of its user, twelve at most (default).
5. **The weeks** and **the days**: the last eight and the last fourteen whole ones, each as a table (default).
6. **Repositories by way in**: of the last whole month, beside the month before and with the folders in them.
   The first row is all of them together, for a repository with two ways in still counts once.
7. **Visits by part of the site** and **Visits by page**: how many visits came there.
   A site has them once it [names its pages](../009-sending/site.md#what-needs-no-words).
8. **What happened**: how often each other [event](../010-places/places.md#the-same-everywhere) did.

- A project that counts repositories has months alone, for their numbers are kept by the month.
- One that counts visits says how many there were, and that nobody asks there who comes back.
- What is over the most of a part is counted under it, and comes in its place once something there is decided.
- What happened and the visits stand in two columns: the last two whole months, or weeks, or days (default).
  It is the longest of these that there are two of.
  Events and parts stand in the order of the vocabulary, so that the eye learns where to look.
  Pages stand by their visits, the most visited first (default).
  At most 60 of each are there, the most frequent ones, and what a test does is not counted (default).
- A month, a week or a day that was not seen whole is on no page, and neither is the running one.

## The page of what happens

A project has a page of [what changed](../006-counting/changes.md) and of all that happens there, at `/harbour/happened`.
It is for who wonders how it goes, without a question yet.

1. **The first sentence**: how many events got worse, and how many got better.
   Whether more of one is good is said by [its makers](../006-counting/names.md), and by nobody else.
   The line under it says which days are held against which, and how many changed without being good or bad.
2. **The times**: how often everything together happened today, in 7 days and in 30 days, each beside the time before it.
   The page is about one of these, and that is 7 days at first (default). `?days=1` and `?days=30` ask for the others.
3. **What changed**: what got worse, then what got better, then the rest, and in each the furthest first.
   Each says how much more or less often it came, both counts, on which day that began and what came out then.
4. **What is new**: one line that counts the events which only began, for a busy project has dozens of them in a week.
   Behind it they stand by name, the most frequent first.
5. **What happens here**: each group with its number and what that counts, and behind it its names.
   What is in no group stands under **In no group**.
6. **Who did it**: persons, pipelines and agents, each with their number.

- An event is called what [its makers call it](../006-counting/names.md#a-name), and by its own words without that.
- It takes over whether more is good from a name that it shares with others, as long as all such names agree.
- How much more is said as people say it: "49 % less often", "twice as often", "4.5 times as often".
  Of fewer than 20 in both together only the counts are said, for a share of a few is no fact (default).
- A version is said to have come out when the change began, and never to be why.
- When nobody says what is good, the first sentence says only how many events changed.
  "Nothing got worse" would be a guess.
- Until there are days to hold these against, the page says so, names no change and shows the counts alone.
  Those have the running hour in them, so that whoever sends a first event finds it there at once.
- What a test does is not in it.
- In the text each group is one line, for with all of its names a busy project would fill several pages.
- Until its look is chosen it is a text for whoever asks (open).

## The page of errors

At home a project has a page of its [faults](../011-logs/faults.md), at `/harbour/errors`; `/errors` has those of all.
It is for who wonders what is going wrong, where, and since when.
It needs nobody: whatever has to be decided stands on the first page.

1. **The bar of the page**: what is read, over which time, what is looked for, and whether it is live.
   - What is read is one project, or all of them. The list has the number of open faults of each, the most first.
   - The time is 15 minutes, 1 hour, 24 hours (default), 7 days or 30 days, or from one moment to another.
   - What is looked for is free text. Every other choice stands beside it as a word that a press takes away,
     such as `source: ferry-api` or `not part: poller`.
2. **The strip**: that time in up to 96 columns, errors and warnings over the rest in a faint ink.
   A column says its counts when somebody points at it, and leads to its own time.
3. **Beside the list**: the levels and the sources, each with its count and a box to tick.
   The lasting sources come first, then the busiest, 50 at most, and one line counts the others.
   Passing sources are folded under one line. On the page of all projects they stand by project.
   Each count goes by all other choices.
4. **The list**: one row for each fault, under the two words **Errors** and **Lines**, which lead to each other.
   - A stripe and a word for its level; its state, unless that is ongoing; its words on one line, its blanks fainter.
   - Under these where it arose; beside them its source, or how many it has.
   - How many lines it has in that time, with their course, and when it last and first came.
   - A fault that is a [problem](../011-logs/faults.md#a-fault-and-a-problem) has the number and the heading of that.
   - The last seen comes first; the most lines and the newest can be asked for, and so can those set aside.

- Errors and warnings are ticked at first.
- Without a fault it says "Nothing went wrong in harbour in the last 24 hours."

## The page of a fault

A fault has a page at `/harbour/errors/12`, within the same bar, strip and columns, in the place of the list.

1. **What it is**: its words in full, its state, where it arose, its counts, its first and last time, and its choices.
2. **Its course** in that time.
3. **One line of it**, the latest first: "Line 14 of 2,434", with First, Older, Newer and Latest.
4. **How it divides** between sources, parts and levels, at the side.

### A line

- A line is read as what it is:
  - **a stack**: its message, then each place. Those of the makers are bright, and every run of others is one line,
    such as "14 places in the runtime", which opens where it stands.
    The first own place shows its [code](../011-logs/logs.md#code), with its row marked, and each other one opens.
  - **a report of a crash**: what went wrong, the version and the platform, and the rest folded.
  - **the log of a call**: its error, and its steps as a list.
  - **anything else**: its rows as they were written.
- Below stand its fields. The source, the part and each field have a `+` that looks for it,
  and a `−` that leaves it out.
- **The lines around it** open below, with this one marked, and more at each end.

## The page of lines

`/harbour/logs` has the lines themselves, and `/logs` those of all projects, with the same bar, strip and columns.

- A line is one row: its time, its level, its source and its words, its part and its fields fainter.
- The newest stands at the bottom, 200 on a page (default), and the way to older ones at the top.
- Lines of one source in a row that are of one fault are one row, with how often it came: "× 42".
- A line of several rows shows the first, and says how many more there are.
- What was [not kept](../011-logs/logs.md#what-is-not-kept) is one quiet row in its place.
- A row leads to the page of that line, `/harbour/logs/1798512290000000`, which has it as the page of a fault does.
- When no line came for 10 minutes, it says so, for silence may be a fault as well (default).

### Live

- **Live** makes the time follow now: the page asks for what is new every 2 seconds while it is seen (default).
- New lines come in at the bottom while the page stands there.
  Whoever scrolls away stays where they are, and "12 new" counts what came; that word or `End` leads back.
- The faults, the strip and the counts follow every 10 seconds (default).
- Ending it keeps the time that was there.

### Both pages

- An error is red and a warning yellow, each with its word, `ERR` or `WRN`. All else has quiet ink.
  Nothing is orange, for these pages ask nothing of anybody.
- Their rows are closer together than elsewhere, for a person looks through many of them.
- All that is chosen stands in the address, so a link shows the same again.
- Without a script all of it works by links and forms, but for live and the keys.
- As a text both have the same facts, and every question that a page asks can be asked of the text.
- They have keys beside [those of every page](parts.md#focus-keys-and-motion): `r` resolves, `i` ignores, `l` is live,
  `[` and `]` go to another project, `e` and `E` to the next error and the one before, and `Esc` goes back.
- They answer within 100 ms at the server for a week of one project, and within 500 ms for 30 days of all (default).

## In every state

| State                      | What the page does                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| nothing to do              | says "Nothing needs you.", what went on, and when the last message came                   |
| loading                    | is there at once: the server sends it whole, so there is no skeleton and nothing jumps    |
| new facts while it is open | counts them in the bar, "3 new", and changes nothing under the eyes until that is pressed |
| a project does not answer  | says so, and counts nothing of it (default)                                               |
| no project answers         | says "No project answers.", for nobody can tell whether anything needs them (default)     |
| no message for an hour     | says so in the first sentence, for silence may be a fault as well                         |
| no message ever            | says "No message came yet." (default)                                                     |
| more than it can hold      | shows what waiting costs most, and one row that says how many more                        |
| printed, or without colour | reads the same: every colour also has a shape and a word                                  |

## On a phone

- The same facts in one column: the evidence of a choice stands between the sentence and the buttons.
- The bar has the moment, behind which is the text, and a button to find.

## How fast

- The first page is one document of at most 50 KB, readable without any script (default).
- Its typefaces and its script are files of their own, which a browser asks for once.
- It answers within 100 ms at the server, and a press answers within 100 ms on the screen (default).
