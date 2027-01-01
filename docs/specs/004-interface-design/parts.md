# Parts

Every part of the interface, and every aspect of each.

## The aspects

A part is designed when each of these is answered, or left out because it does not apply:

- **Tells**: the one thing it says, and which act of a person it serves.
- **Words**: its text, and how that is made.
- **Looks**: shape, size, type and place.
- **States**: at rest, pointed at, in focus, pressed, waiting, empty, too much, broken.
- **Hands**: mouse, touch and keys.
- **Aloud**: what a screen reader says.
- **Small**: what changes on a phone.
- **Text**: what an agent reads instead.
- **Never**: the mistake it is made to prevent.

## What all parts share

### Numbers and times

- A headline has its numbers up to twelve in words; everywhere else they are figures, as in 9,655.
- What is worked out and not counted says "about", such as repositories, a rate, or when something is proven.
- A time is that of the reader: "03:12" today, "yesterday, 23:10", and from the day before on "24 December".
- Every number is a fact that can be pressed, but for a time and for how long something took.
- Units are written out: "40 seconds ago", never "40 s".

### Colour

| Name                 | Dark      | Light     | Used for                                                |
| -------------------- | --------- | --------- | ------------------------------------------------------- |
| page                 | `#0f1a1f` | `#f6f9f9` | the ground of everything                                |
| raised               | `#17262c` | `#e9efef` | a choice, and the bar's own buttons                     |
| away                 | `#14232a` | `#e6eded` | the hours this person was away, in charts               |
| ink                  | `#eef4f3` | `#10201f` | what is settled                                         |
| quiet ink            | `#b9c7ca` | `#3c5054` | what explains                                           |
| faint ink            | `#93a7ad` | `#51666b` | units, numbers of problems, axes                        |
| good                 | `#4fd08f` | `#0d6e42` | what went well: a proven repair, a project              |
| bad                  | `#ff7466` | `#bd2b1f` | what went wrong: an error, a repair that did not hold   |
| warning              | `#e2c65f` | `#705a00` | between good and bad: has errors, went badly, a warning |
| word in code         | `#c9b0ff` | `#5f35a8` | a word of the language, in rows of code                 |
| literal in code      | `#86dccb` | `#0a5c57` | a text or a number, in rows of code                     |
| key                  | `#62b6ff` | `#0b62ab` | what leads on: a count, a way, a repair, a version      |
| you                  | `#ffb357` | `#955000` | what needs this person, and nothing else                |
| hollow, did not come | `#c9d6d8` | `#3c5054` | the edge of a dot                                       |
| column of a count    | `#6d868f` | `#728a92` | how often something came, where that is neither         |
| edge of a choice     | `#63808b` | `#6b838b` | a button that is not filled                             |
| calm                 | `#22363e` | `#d3dfe1` | the ground of a state that needs nobody                 |

- Text has a contrast of 4.5 at least, and a shape 3, on each ground it stands on; a test works them out.
- The light motif follows the system, by the same names and the same test (default).
- Paper gets the light one (default).
- **You** and **good** are the ground of a [state](#the-state) as well, where that is what the colour means.
  What stands on them has one colour, which a test works out in the same way.
- Whatever colour says, a shape and a word say too.
- An arrow beside how much there was is green or red where [its makers say](../006-counting/names.md#a-name)
  the same of all that the number counts, and "better" or "worse" stands beside it. Any other is grey.
- [The logo](../../assets/logo/README.md) alone has colours that say nothing of how things stand.

### Type

- **Figtree** for sentences and counts: 600 for a fact of Reflex, 400 for what is said or explained.
- Both come from this Reflex itself, so a page asks nobody else for anything.
- **Atkinson Hyperlegible Mono** for what must be copied exactly: a version, the number of a problem, an error's words.
  A version that is a digest of a commit is called by its first seven letters, as git does.
  The text of a page has all of it, and so has a pointer that rests on it.
  Its 0 and O, and its 1, l and I, cannot be mistaken.
- Counts stand in figures of equal width, with the unit in faint ink.
- Nothing is smaller than 13 px, and nothing is set in capitals.

### Focus, keys and motion

- Focus is a ring of 2 px in ink, 3 px off the part, on every part that can be pressed.
- `j` and `k` go to the next and the previous thing, and `Enter` opens it.
- `/` finds, `H` shows what happened, `E` the errors in log lines, `D` the daybook, `1` to `3` choose, `L` is Later, and `T` shows the text.
- A key first opens a thing that is closed, so nobody chooses what they did not read (default).
- Whatever moves takes at most 200 ms, moves because something changed, and stands still for who asks for less motion.
- Nothing above the finger or the pointer moves when something is pressed.
- While one choice is under way, the others of that thing say that they are disabled, and the focus stays.
- What a page asks for by itself never puts back an answer from before a choice.

## The mark

- **Tells**: how something is known. It serves judging.
- **Looks**: a circle of 14 to 22 px, before the words it belongs to.

| Mark                       | Means                                        |
| -------------------------- | -------------------------------------------- |
| solid, in green            | proven                                       |
| a ring                     | said, and not proven                         |
| a ring that fills          | being proven: by thirds of the runs it takes |
| a red ring, struck through | did not hold                                 |
| solid, in ink              | only counted, as a person decided            |
| an orange ring, dotted     | waits for this person                        |

- **States**: it changes once, when the fact does; the ring that fills moves on by thirds, never by the minute.
- **Aloud**: nothing, because the words beside it say it.
- **Text**: a word before what it is about: `proven`, `said`, `proof 1 of 3`, `failed`, `in hand`, `waiting`,
  `only counted`.
  What stands under Decide needs a person, so it has none.
- **Never**: a mark without words, or a colour that is not also a shape.

## The state

- **Tells**: where a problem stands, before anything is read. It serves saying go, and judging.
- **Words**: one or two, as large as there is room for: at least four times the running text on a wide screen.

| Word       | When                                                           | Ground | Shape                               |
| ---------- | -------------------------------------------------------------- | ------ | ----------------------------------- |
| Repair it? | it goes on, and waits for the go of a person                   | you    | a dotted ring, with a sign to go    |
| Can wait   | it waits for that as well, and does not go on                  | calm   | a dotted ring, with a sign to go    |
| Close it?  | its errors [stopped](../007-problems/problems.md#what-stopped) | calm   | a dotted ring, with a tick          |
| Answer it? | its agent asks something                                       | you    | a dotted ring, with a question mark |
| Came back  | its repair did not hold                                        | you    | a dotted ring, with an arrow back   |
| Waiting    | it is on the queue                                             | calm   | a ring, with an hourglass           |
| In repair  | an agent has it                                                | calm   | a ring, with a spanner              |
| Repaired   | an agent said so, and nobody used it yet                       | calm   | a ring, with a tick                 |
| Holding    | no error came since its repair, and proof is due               | calm   | a ring that fills by thirds         |
| Solved     | the repair is proven                                           | good   | a solid disc, with a tick           |
| Closed     | a person saw that it is over, or Reflex counted it             | calm   | a solid disc, with a tick           |
| Counted    | a person chose to only count it                                | calm   | a solid disc, with a tally          |
| Not ours   | its makers say that they cannot mend it                        | calm   | a solid disc, with a person         |

- The colour of the person is there where the first page has it under [Decide](#a-thing-to-decide), and nowhere else.
  So "Came back" is calm too once nothing comes any more.
- **Looks**: the whole top of the page in the colour of the ground, and the shape of the [mark](#the-mark) drawn large.
  Under the word stands what broke, then what an agent said, what happens without this person, and the choices.
- **States**: it changes with the fact, never by itself: an open page counts that as [new](#the-bar).
  What comes of a choice stands beside its button, and under it on a phone.
- **Aloud**: the word, before the heading. The shape is silent.
- **Text**: the mark, such as `needs a person`.
- **Never**: orange for what needs nobody, or a word that says more than is known: what an agent said is not solved.

## Whether it grows

- **Tells**: whether it still happens, and faster than before. It serves saying go.
- **Words**: a verdict, and what it is made of: "Getting worse", "36 in the last 6 hours, 22 in the 6 before".

| Verdict                | When                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| It began 2 hours ago   | its first error is no older than 7 hours, so there is nothing to compare with                                                  |
| Getting worse          | the last 6 hours had more than the 6 before, beyond chance                                                                     |
| Getting better         | they had fewer, beyond chance                                                                                                  |
| It stopped             | [it stopped](../007-problems/problems.md#what-stopped), or its repair is proven, or none came after five and it does not go on |
| Only in older versions | what still comes is from before the repair, or from before versions that run without it                                        |
| It comes and goes      | it is quiet for no longer than it once was before it came back                                                                 |
| It goes on             | chance explains the difference, or few came, of what [goes on](../007-problems/problems.md#what-goes-on)                       |
| Now and then           | the same of what does not go on                                                                                                |
| Once so far            | the first error is the only one                                                                                                |
| None lately            | both had none, and there were more than one                                                                                    |

- The word never says otherwise than [the harm](#the-harm), which stands on the same pages.
- Beyond chance is what equal hours would bring in one of twenty cases at most (default).
- The running hour counts for as much of it as is over.
- One that stopped says since when none came, and no other time: "none since 08:00".
  So does one that comes and goes. For how long it was quiet before stands with [what waiting costs](#a-thing-to-decide).
- What is younger than the 12 hours is compared with as many hours as it had before the last 6.
- Where few came it says when the last one did: "4 in 12 hours, the last one 3 hours ago".
- **Looks**: an arrow or a line before it. Only what gets worse is red, and only what is proven is green.
- **Text**: `trend`, with its counts.
- **Never**: a verdict without its counts, or that there are too few to say anything: when it came last is always known.

## How many meet it

- **Tells**: how bad a problem is for whoever uses the project. It serves saying go.
- **Words**: one in so many, and the counts: "About 1 in 49 visits", "14 of 687, in the versions that have it".
  In a browser it is a visit, on a machine a run, and at a server a request, its own jobs among them (default).
  Runs are counted by the place and not by the step, so no page says "1 in 72 room requests".
  Every page that says a share says this one.
  From a hundred on it is rounded to two figures.
- **Looks**: that many dots, of which one is red, from 3 to 100 of them. Below and above that the words stand alone.
- **States**: a single error says nothing of its own version, so it stands beside all that ran since that came out:
  "1 in 1,700 requests", "1 of 1,727, since the version that had it".
  What comes [in no run](../006-counting/names.md#a-step) by the word of its makers has none, and hours in the place of runs.
  Nor has a server that had more errors than runs.
- **Aloud**: the words. The dots are silent.
- **Text**: `often`.
- **Never**: a share in per cent, which nobody can see before them.

## The harm

- **Tells**: how bad a problem is for whoever uses the project. It serves choosing what to look at first.
- **Words**: how often it came, [how many meet it](#how-many-meet-it), and whether it goes on.
  "15 errors in 24 hours, about 1 in 72 requests. The last one came within the last hour, and more come."
  "15 errors in 24 hours, about 1 in 72 requests. The last one came 5 hours ago."
  "An error came once in 730 visits, 2½ hours ago."
  What somebody cannot do because of it is [its name](../007-problems/problems.md#what-it-is-called) already,
  where its makers say that.
  Who repaired it knows better, so a sentence of that comes first, with how many meet it before their words:
  "In about 1 in 72 requests somebody saw an empty room, says mender-1. 15 errors in 24 hours. The last one came 5 hours ago."
  When the last one came always stands with it, whatever the state is called.
  On its own page the first part stands alone under its name, for the counts stand beside it.
  In a list of what can wait it is one line: that first part, or "15 errors, about 1 in 72 requests.",
  and when the last one came: "The last one came 5 hours ago."
  Of what came once it says when that was: "8½ hours ago."
- **States**: [it goes on](../007-problems/problems.md#what-goes-on), it comes and goes, it stopped,
  it came now and then, or once. It comes and goes while it is quiet for no longer than once before:
  "18 errors in 24 hours. The last one came 9 hours ago. It was quiet for 14 hours before, and came back."
  Where nobody knows how many meet it, it says in how many bursts it came: "6 errors in 24 hours, in two bursts."
- What goes on hurts more than what does not, what came more than once more than what came once,
  and among those the one that more people meet. One error alone says little of how many will.
  Where nobody knows how often it ran, it comes after what is broken,
  and is called that only when nothing ran in 24 hours.
- The lane of a project says that of the problem that hurts most there, and never a share of all that ran.
- **Never**: "times" without saying of what, or a number of people from anybody's words: only what is counted has one.

## How many errors

- **Tells**: how many errors came, in the same words on every page.
- **Words**: what is open first, and beside it what is repaired by now: "2 errors, and 588 of what is repaired by now".
  Where only one of the two came it is said alone: "588 errors of what is repaired by now".
  Where nothing beside it says when the last open one came, it does: "17 errors, the last one 2 hours ago".
- **Never**: one of the two alone where both came, for two pages would then tell two numbers of the same hours.

## The dots

- **Tells**: what came, and what did not. It serves judging, and saying go.
- **Looks**: the last 24 hours on one clock, the same in every chart. It ends at now.
  - A solid dot, in red, is an error that came.
  - A hollow dot is one that was to be expected and did not come.
    All of them are as many as [the repair](#the-way-of-a-repair) is said to have kept away.
    Of errors that come many at a time none is expected, for so many an hour says nothing of the next one.
    What stands beside their repair is for how long none came, and that this is longer than ever before.
  - The hours this person was away have a lighter ground; now is a line.
- **Words**: under it the first error, the version of the repair and now; over it what one dot stands for, such as
  "5 errors", and beside it what a hollow one is.
- **States**: columns grow to the height there is, then a dot stands for 2, 3, 5, 8, 10 or more errors, and says so.
  An hour with an error always has a dot (default).
  Without an error there is no chart.
- **Hands**: pointing at a column of the large one shows its hour and its errors; the arrows walk through the columns.
- **Its total**: how many errors came since the first one stands beside it, and says how many of them it shows:
  "16 errors since yesterday, 09:25, 13 of them in the last 24 hours."
- **Aloud**: one sentence: "In the last 24 hours 3 errors came, and about 9 that were expected did not."
- **Small**: as wide as the page, with wider hours; in a list only the dots, without words.
- **Text**: the same sentence, after `lately`.
- **Never**: a line drawn through a few errors, an axis without its unit, or an error that is still to come.

## The first sentence

- **Tells**: how the projects are, and how many things need this person. It serves the first five acts.
- **Words**: "Tram is failing. Four things need you.", or "All is well. Nothing needs you."
  A project is called by its name there, so "tram" stays as its makers write it.
  Numbers up to twelve are words. The next line is the news: which repairs held, which did not, whether an agent works now, and how many more can wait.
- **Looks**: 44 px at 600, at most two lines; only the number and its noun are orange, and they lead to those things.
- **States**: while somebody decides, it counts down; at nought it says so and loses its orange.
  "Nothing needs you now." where something is left that can wait.
- **Small**: 34 px.
- **Never**: a number that differs from the rows under it, a greeting, or an exclamation mark.

## A thing to decide

- **Tells**: one fact, what it costs to wait, and the choices. It serves saying go and answering.
- **Words**: the fact in one sentence, [the harm](#the-harm), whether its repair held, and the choices.
  Opened, the error's known words and what comes of each choice stand there as well.
  What happens without a person is what comes of Later, with until when: "It moves up by itself once it goes on."
  How many more errors come follows from the last 24 hours, or from the last 30 days when none came in those.
  It never follows from less than an hour, for a burst says nothing of the hours to come (default).
  Once chance would explain only once in twenty times that none came for an hour or more, no more are
  expected.
  Then it may be closed, and says for how long none came: "It stays open, though none came for 2 hours." (default)
  It keeps its place in the order, for what comes in bursts may come back (default).
- **Looks**: the project and the number of the problem, and under them the fact, the harm and the choices in one row.
- **States**: one stands in full: the first to decide.
  It is larger, and its choices stand under each other, each a button that says what comes of it.
  The first is filled, and says that it is the best one, and why. The others are calm, and say it in one line each.
  Each other one is small, for the same words under each of four things say nothing.
  What comes of its choices is there on focus and under a pointer until `Escape`, for a screen reader, and once it is opened.
  What can wait is its name with why it can, such as "Stopped", and how many meet it. It has its choices once it is opened.
  On the page of its project nothing says whose it is.
  Opening another one closes none, for then it would move away from under the finger.
  Decided, it folds to one line with **Undo**, which stands until an agent takes the task.
- **Hands**: its sentence opens it; `j`, `k` and `Enter` do the same.
- **Aloud**: a heading, then the text in that order, then the buttons, each with what comes of it.
- **Text**: `how bad`, `stands`, `words`, `counted`, `said`, `without you` and `choices`, each on a line.
- **Never**: a button that has to be pressed to learn what it does.

## A choice

- **Tells**: what a person can do, and what follows.
- **Words**: a verb and its object, such as "Let an agent repair it"; the consequence stands beside it.
  One of them is the best, by the harm: repair what goes on, close what stopped or came once,
  and repair what is over its budget in most of its rounds since that began (default).
  Leave it where half of the rounds that prove its end came already. It says why: "Best: close it, for it stopped."
  On the page of a problem that of a repair says how long its proof takes, or why no count can prove it.
- **Looks**: 44 px high at least. The first is filled with orange, the others have an edge.
  One filled button on a page, at the thing that stands in full, and only where that needs somebody now:
  it goes on for more than very few, or its agent asks. What can wait has none on any page, nor has a budget that would become wider.
  On the ground of a [state](#the-state) it is filled with the ink of that ground.
- **States**: pressed, it answers within 100 ms by what it did: "On the queue, first in line".
  Refused, it says why, in the same place.
- **Hands**: `1` to `3`, or a press. At most three buttons.
  Later stands beside them as a quiet link, on everything that needs a person, and opens the next thing.
- **Without a script**: each is a form, and leads back to the page.
  Then a problem that is only counted has no Undo.
- **Never**: "OK", "Submit" or "Are you sure?": there is Undo.

## What somebody reported

- **Tells**: what a person met or wishes, in their own words. It serves saying go, and answering.
- **Words**: their title and their words, quoted and letter for letter. A bracket in them is no blank.
  Above them stands whose it is, as in "A bug from Ada, 08:29".
- **Looks**: the title has 400 where a sentence of Reflex has 600. The picture is small beside the words, and opens whole.
- **States**: at most 280 characters of the words, and all of them on [its page](../016-reports/reports.md#its-page).
- **Text**: `wrote`, and whether there is a picture.
- **Never**: a count of reports among those of errors.

## What somebody said

- **Tells**: words that Reflex did not count. It serves answering and judging.
- **Words**: quoted, with who said them and when: "said by the agent that has it, 07:52".
- **Looks**: a ring before it, and 400 where a fact has 600.
- **States**: at most 280 characters, then it opens. Links are shown whole and are never followed by Reflex.
- **Text**: `said`, with who and when.
- **Never**: a said sentence in the type of a fact, or one that is drawn as anything but plain text.

## Known words

- **Tells**: what the error itself said, as far as the project recognises it.
- **Looks**: the mono face in quiet ink; each blank is a dashed blue box with its kind inside, such as "file".
- **Aloud**: "blank, file" for a blank.
- **Text**: the same words, with `[file]` for a blank.
- **Never**: a guess at what stood in a blank, or a word that is not on the project's list.

## A fact

- **Tells**: a count within a sentence, and that it can be pressed. It serves wondering.
- **Looks**: blue, with a dotted line under it, and a full one while it is pointed at or in focus.
- **Address**: a fact of a problem is `project/number/name`, such as `harbour/51/errors`.
  One of who used a project is `project/time/name`, such as `harbour/2026-11/came-back`.
  That time is a month, a week as in `2026-W48`, or a day as in `2026-11-30`.
  One of a way in has its name behind it, such as `harbour/2026-11/used/terminal` and `harbour/2026-11/folders/action`.
  How often an event happened is `project/time/happened` with its words, such as
  `harbour/2026-11/happened/build/end/badly`.
  Pressed, that says how often a person, a pipeline and an agent did it, by the name that its makers gave it.
  It is there of any time of which something was seen, so nobody waits for the end of a day to ask why.
- **States**: pressed, it says how it was counted, in place, and offers **Find out why**, with what comes of that.
  Within what is pressed as a whole it is only a word in bold.
  Asked, it says so until the answer is there: "Asked 9 hours ago. It waits for an agent."
  Then the answer stands there whole, with who said it and when, and what the fact says now when that differs.
  It comes before all else, and its first sentence is the largest of it, up to 200 letters (default).
  Once an agent took it, [what was done](#what-was-done) stands beside it, or below it on a small screen,
  and so does how it is counted.
- **Without a why**: what went on, in the line under the first sentence, for each problem in it has facts of its own;
  and how many repairs of a kind held, for that is a question already (default).
- **Small**: the same, on a sheet from the foot of the screen.
- **Without a script**: the fact leads to its address, a small page that says and offers the same.
  Once somebody asked, its heading is that question: "Why 188 errors?", with the number that stood there then.
  The number is the largest there, and below it the problem leads back to its own page.
- **Text**: its address gives an agent the same, and `reflex why <address>` asks.
- **Never**: a number that cannot say where it comes from.

## A why

- **Tells**: what somebody asked at a fact, and what came of it. It serves wondering.
- **Words**: "Why 188 errors?", with the number that stood there when it was asked, and under it what that is about.
- **Looks**: a row under Look like that of a problem, with its mark: waiting, in hand, or a ring once an agent answered.
  When its agent asks something, it stands under Decide after the problems.
- **States**: an answer stands under Look when it came since this person last looked.
  The first 280 characters of it stand there, and all of it at the fact.
- **Text**: a thing like any other, named by the address of its fact.
- **Never**: an answer in the type of a fact, for Reflex did not count it.

## The project

- **Tells**: whose fact this is, and whether it leaves the machine.
- **Looks**: its name, and the number of the problem under it; a house of 16 px behind one that lives here, once
  others are linked.
  Its own logo stands on a light tile of 22 px before it, once a project can hand one over (default).
- **Hands**: a sentence under Look leads to the page of its problem, and so does the number of the problem of a why.
  What stands under Decide, and what is open under Can wait, has a quiet link for it: "More about it".
- **Aloud**: its name, and "on this machine".
- **Never**: a colour for each project, for every colour has a meaning of its own.

## Autofix

- **Tells**: whether each problem of a project goes to an agent by itself. It serves setting the bounds.
- **Words**: what happens now, then what the switch would change, with how many open ones go at once.
  While as many went as may in a day it says how many wait for room.
- **Looks**: a row between two lines under the top of the page: the name, a sentence, and a switch at its end.
  On is green with the knob at the right, off is an outline with the knob at the left, and the word stands beside it.
- **States**: once pressed the page is told anew, and the switch keeps the focus.
- **Hands**: a press, Space or Enter. The keys 1, 2 and 3 never reach it, for they are for what needs somebody.
- **Aloud**: a switch called Autofix that is on or off, described by its sentence.
- **Small**: the sentence stands under the name and the switch.
- **Text**: "autofix: on." or "autofix: off." with the same sentence.
- **On the first page** one line under the lanes says at which projects it is on, and leads to where it can be turned on.
  A project that never told anything is not in it.
- **Never**: a switch that changes something without saying what it will do before.

## Left out

- **Tells**: that something a project told [is on no list](../009-sending/messages.md#what-is-left-out), so it was not
  counted. It serves the makers, who alone can put the word on a list.
- **Words**: how many things in seven days and when the last one came.
  Then each kind of them by the words that are known, how often it came, and which version told the last one, and where.
  It ends with what to do.
- **Never**: the word that is on no list. It says that Reflex does not keep it.
- **Looks**: one folded row under that of autofix, with how many and when beside its name, for what needs somebody
  comes first. Opened it lists eight kinds at most (default).
- **Text**: the same, with the command that hands the vocabulary over.
- **On the first page** one line for each project that has any, which leads there.
- **Without any** it is not there.

## The way of a repair

- **Tells**: who is on it, how far it is, and whether it held. It serves judging a repair.
- **Words**: a name for each stage, and one short sentence. What is alive goes by what happens now.

| Stage    | While it is alive    | Over when                                                        |
| -------- | -------------------- | ---------------------------------------------------------------- |
| Asked    |                      | somebody let an agent repair it, or it went by itself            |
| Taken    | Waiting for an agent | an agent took it, by its name                                    |
| Repaired | In repair            | its agent said so, and what was wrong where it told that         |
| Out      |                      | somebody used that version, or it told that it runs              |
| Watched  | Being watched        | enough runs came without the error, or it came back              |
| Proven   |                      | chance is no explanation any more, or else **Came back** ends it |

- No time stands above an earlier one: a version that was out before its agent said so makes one stage of both,
  "Repaired and out".
  One that was out before an agent took it stands where it belongs, as "Out already", at the time in the table of versions.
- A repair proves less where its errors stayed away for an hour or more before it was out, and longer than ever before.
  The state says so: "The last error came 2 hours before its repair was out, so it may have stopped by itself."
- Later versions hold the repair as well. **Out** says how many there are, and one visit to any of them counts.
  Until then it is being watched, and says that nobody visited since.
- What is proven is watched on: **Watched** says for how long by now, and in how many runs.
- **Looks**: from the top down on one line, each with a shape: a disc with a tick, a blue ring that turns for the one
  that is alive, a hollow ring for what is to come, and a red triangle where it came back. Only the proof is green.
  Its time stands at the right. What is watched has a bar for how much of its proof is there.
- **States**: before a go it is not there: what comes of that stands beside [its button](#a-choice).
  A second try is "Repair number 2". What was done before stands under [what was done](#what-was-done).
  An error that came only once can never be proven by a count. It says so, has no bar, and is watched on.
  What is measured has no version that comes out, for rounds judge its commits.
- **Aloud**: each with done, now, to come or failed. The one that is alive is the current step.
- **Text**: a line for each once somebody asked, with its state, its time and its sentence.
- **Never**: a moment that nobody knows, or a bar for how far an agent is.

## How it stopped

- **Tells**: what is known of errors that [stopped](../007-problems/problems.md#what-stopped) though nobody repaired them.
  It serves closing them, or having them repaired after all, and stands on one that closed by itself as well.
- **Words**: three stages. **The last error**: in which hour, and in which version.
  **Gone**: the first version that ran without them, for something that changed by then may have mended it.
  It leads to what changed since the last one that had them, where its makers say [where that is](../006-counting/names.md#what-changed).
  Where no version is known to be without them it is **Quiet**, and says whether a newer one came out at all.
  **Not repaired**: nobody told of a repair, or the last one did not hold.
- **Looks**: as the way of a repair, with a hollow ring for the repair that never was.
- **Text**: a line for each.
- **Never**: that a version mended it, for Reflex counts and does not know.

## What was done

- **Tells**: how a problem, or a why, came to stand where it stands. It serves judging, and the next agent.
- **Words**: who did what, one sentence each: "mender-1 took it.", "Somebody chose "Use the mirror"."
  Reflex knows an agent by its name, and of a person only that it was one.
  What a program added to that name stays away, such as the moment of a task: `runa-0f0c` is Runa.
  The queue has the whole name, for an agent has to know its own.
- **Looks**: the time at the left in faint ink, the sentence beside it, and what was said under it as a quote.
- **States**: the last one first; the first error of all stands at the end.
  At a problem it is there only when more was done than [the way of its repair](#the-way-of-a-repair) tells.
  At a fact it has every why that an agent ever took there, down to when the first of them was asked.
  What an agent said is quoted there, unless it stands above it already.
- **Text**: a line for each, with its time.
- **Never**: a sign of life, for it tells nothing once the next one came.

## Work in hand

- **Tells**: what agents do now, what is watched, and what held. It serves looking, and judging a repair.
- **Words**: one sentence of how far it is.
  "An agent has worked on it for 18 minutes." "Proven about 12:27, if no error comes."
  "Repaired within 3 hours, and it held.", which counts from its first error.
  How many runs and errors that goes by stands on the page of the problem.
  What [closed by itself](../007-problems/problems.md#closed-by-itself) says after how many runs, and can be opened again.
- **Looks**: up to four columns under **What agents do**, or **What agents repaired** where none works or is to.
  Where nothing but what closed by itself stands there, it is called **What is over**.
  Each has a sign that is known before it is read:
  a blue ring that turns for work, a bar for how much of a proof is there, a green tick for what held, and a grey one for what is over by itself.
  A column with nothing in it is not there.
- **States**: without a sign for an hour it says so, for from then on another agent may take it (default).
  An agent often waits longer for a build than for a person, so before that nothing is said of signs.
  Given back, it waits again, with why.
- **Hands**: what broke leads to the page of the problem.
- **Small**: the columns stand under each other, and the ring rests for whoever asked for less motion.
- **Text**: the part is called Look there, and each has its state behind the address.
- **Never**: a list of agents, or a bar that pretends to know how far one is: only a proof has one, once it can be told.

## A lane

- **Tells**: how one project is, how much of it there is, and why. It serves wondering, and what to look at first.
- **Words**: the [health](pages.md#the-lanes) in one or two words, the [vital](../006-counting/pulse.md#the-vital)
  with what it counts and what the day before was, as in "46 visitors, the day before 41", and why.
- **Looks**: a face, the name with its health, the number at 28 px, and the hours over the reason, each in a column.
  The face is a square with one or two letters of the name.
  Every health has a shape of its own: a triangle, a diamond, columns that die away, an open ring, a hollow ring, a square, a cross, a disc.
- **States**: a project that did not answer, or waits for its first message, has neither a number nor hours.
  What [runs by the clock](../006-counting/pulse.md#when-it-is-due) has the time of its last run in the place of the number.
- **Hands**: the whole lane leads to the page of its project, and each reason in it to its own.
- **Aloud**: the name, the health, the number and the reason; the hours are one sentence.
- **Small**: the face, the name and the number stand beside each other, and the hours and the reason under them.
- **Text**: a point for each lane with its health and the reason, a line for where all of that is, and a line with its number and its hours.
- **Never**: a sum over projects, for a visitor of two is counted twice; or a card, for cards do not compare.

## The beat

- **Tells**: when a project ran in the last 24 hours, and when something went wrong.
- **Looks**: a column for each hour, of [the number above it](#a-lane) where its makers count that by the hour, and else
  of how often it ran. It is the same on every page.
  From below it shows how much of it went wrong: red and whole of a problem that is open, green and in slices of what is repaired by now. One error in a busy hour is still seen.
  Its height is the root of its count, so that a quiet hour is still seen beside a busy one.
- **Aloud**: "Errors came in 6 of 24 hours."
- Under the first ones of a page one line says what the colours mean, of those that are there.
- **Never**: an axis, or a number on a column: the page of the project has those.

## The months

- **Tells**: how many of a month's visitors came again in the next.
- **Looks**: a column for each month and a band to the next, as high as those who came back.
  From the foot up a column holds who came for the third month in a row, who came before, and who is new.
- **New**: a visitor who was never here before, and a repository that was not seen in the month before.
- **Words**: the visitors on top of a column, the share that came back in the band.
- **Aloud**: one sentence for each month, and the same numbers in a table under it, where each can be pressed.
- **Text**: that table.
- **Never**: the running month beside whole ones.

## The ranking

What people came for, in order: each part of a site with its pages within it.

- A visit to a page is a visit to its part as well, so it stands once: the part has the number, and the pages divide it.
- The most visited stand first. A part has room for four pages, and the page for eight parts (default).
  The others are counted under them, and what was never visited is not there.
- All bars go by one scale, so a page can be held against another part.
- A page with one visit has no row, for that says nothing of what people come for (default). It is counted with the others.
- A page has [the name](../006-counting/names.md#a-page) that people know, never its path.
  Where it lies deeper, the words in between stand small beside it, as in "Hook" with "home port, cranes".
- A part that is one page has no list, for it would say the same again.
- A red triangle marks a page on which an error came that nobody repaired yet, and such a page always has its row.
  Beside it stands what went wrong there, which leads to the problem that hurts most of those.
  Only where more than four pages of a part are broken, the part has it as well.
- It is of the last 7 days, or of all there is where that is less, and says so. Today counts as well.
  Of a tool it is of 24 hours, as all else on its page.
- A visit that opened two pages of a part stands at both, so they can come to more than the part. Then it says so.

## Held up

How long the longest wait of the last 24 hours was, as in "The longest wait was up to 1 hour." with that time at 44 px.

- All who waited are never added up: that is longer than the day has hours, and nobody waited it.
- Behind it stands what waited so long, and what half of those that waited stayed within.
  A wait is known by its range alone, so the longest is the end of the last range into which any fell.
  Beyond the last bound it is "over 4 hours".
  Half of them is told of twenty and more, and in no finer steps than ten seconds, a minute or an hour.
- Where fewer than nine of ten were timed, it says how many were.
  What was not timed is never made up from the others: a busy hour is no measure of a quiet one.
- It says whose work that was, agents or people, by how often, where both waited.
- Behind it stands how long that was the day before, once nearly all of that day was timed.
  Until then the foot of [the clock](#the-clock) says from when on that is known:
  "How long anybody waited the day before is not known yet. It is from 1 January, 00:00 on."
- It stands in the top of the page, before why it is so, for it is the first thing that somebody asks of a tool.

## The clock

The last 24 hours of several things, one under the other, so that what came together is seen together.

- Each row has its name and what it is made of, how often it came, and a column for each hour.
  That is its three most frequent kinds by their own names, as in "Cut off by a restart 187, Stopped by a quota 17".
  Where nobody can tell its kinds apart, it says what the name means.
- All rows stand on the hours of the top of the page, with a mark every six hours in the time of the reader.
- Each row goes by its own scale: when it was worst says more than how it compares with something of another kind.
- Beside how often it came stands how often it did the day before.
  While only some hours of that day are known, it is held against those: "37 % more often since 01:00".
  Of fewer than six such hours, and of too few to tell, nothing is said.
- Where [its makers say](../006-counting/names.md#a-name) how long it lasted, its row says how long the longest took,
  and half of them. The one that held somebody up the longest has that in [the top](#held-up) alone.
- What [did the most harm](../006-counting/names.md#what-did-the-most-harm) stands first.
  Of what was only late that is what took the most time in all. What has no room is named with its number.
- Nothing is counted twice. A name for one type of another name stands within that.
  When two names came to the same number, the one for fewer types stands, for it says better what it was.
- How long something took is no row: a [timing](../006-counting/names.md#a-timing) tells that beside what is good.
- A version is a blue diamond where it came out, and its row names it with its time.
- Aloud a row says in which hour it was worst.

## Something bad

- **Tells**: what the makers call bad and what [hits enough to need a decision](../006-counting/pulse.md#what-needs-a-decision),
  as [a thing to decide](#a-thing-to-decide).
- **Words**: its name, how often it came in 24 hours, which share that is, and what became of it.
- It stands in its place by harm: before the first problem that fewer meet.
- **Choices**: "Find out why" is the best one, for nobody looked into it. Then "It is known, leave it", and "Later".
  With the answer of an agent beside it that is "It is known, leave it", "Ask again" and "Later", and none is the best.
- Where somebody left it and it comes twice as often, it says so: "You left it at 225 a day. It is 480 now."
- Its lane and its row among [what went wrong](#what-went-wrong) say how it stands in the place of "Find out why":
  "It waits for you.", "An agent looks into it." or "You left it at 225 a day."

## What went wrong

- **Tells**: something of which [its makers say](../006-counting/names.md#a-name) that more is bad. It serves deciding whether to act.
- **Words**: its name and how often it came, the share of what the project is there for, and what became of it.
  As in "Turns cut off by a restart, 189 times in 24 hours, about one to every 12 turns. All but 2 of them went on by themselves."
- What became of it is said first where there is room for one sentence alone, for it decides how bad it is.
  It is said of two and more, and only where its makers tell it.
  They may say of the others as well what these did: "The other 2 stood still until somebody wrote to them."
- **Press**: "Find out why" beside it leads to [the fact](#a-fact) of the day of which most of them are, the running one too.
  Several events together have no such fact, so they lead to their own page alone.
- **Text**: `what became of it`, and `to find out why` with the command that asks.
- It is the same on the first page, that of the project and those of what happens.

## What changed

What came more or less often than before, the worst first, in rows as those of the clock.

- A row has its name with what it means, how often it came, and two bars by one scale: before, and now.
  Where only some hours of the day before are known, both bars are of those, as in "46 since 02:00, was 129".
  Among what else changed on the page of what happens both counts are of those hours too: "0 was 75, since 06:00".
- Several kinds of one thing that all went the same way are one row by the name of that thing.
  It says which of them changed and has no page, and where only one of them did, that one stands there.
- The bar of now is red where that got worse, green where it got better, and grey where nobody says which it is.
  A shape stands before the name as well.
- Behind it stands how much that is, as in "4 times as often", and since when: the version that came out on that day,
  or the day where none did, or more than one.

- When nothing did, it says so: by more than one day differs from the next, and so no version stands out.
  Nothing is called usual by one day before it.

## The scale

How long one thing takes, as a place between good and poor, so that nobody has to know what 140 ms is worth.

- The number is what three of four stayed within in the last 7 days.
- The scale is a third green, a third yellow and a third red, for every timing alike, so all of them read the same way.
  Where it stops to be good and where it begins to be poor stand under it in their own units.
  The end of the red is twice what is poor, and what is slower stands there.
- A word says it as well: "Good", "Could be better" or "Poor".
  Under it stands that it got slower or faster, and what it was, once it can be held against the days before.
- A timing without a bound for good and one for poor has no scale. It has a page of its own like any other.
- Only what got slower or is poor stands open. Five that all could be better would tell nobody where to look.
- How long something bad lasted is told where that is. Where it is poor it is named before the word on all others:
  "A job in line is poor, at 12 min. Nothing else is poor in 7 days, and nothing got slower."

## The ruler

How far something that is measured is from its budget, so that a disaster and a nuisance look different.

- It ends at twice the budget. So the budget is in the middle of every ruler, and those of a page can be compared.
- The bar goes as far as the measurement does. What is beyond the budget is red. More than twice stops at the end,
  and the words beside it say how many times.
- What is only known as less than something has a bar of dots up to there.
- Its budget stands under the middle in its own unit. The page says the rest in words, so nobody has to see it.

## What is done

A group of names as its makers made it: its name, its number, the question that it answers, and a bar for each answer.

- Behind its number stands what that counts, where its makers say so and its name does not: "Agent runtime, 19 restarts".
- Where several do something, who did how much of it stands in the place of the question: "Agents 81 %, people 15 %".
  Of fewer than twenty a share is no fact.
- What [one or two did over and over](#the-answers) is taken out of its number and its bars, and is said under them.

- It has the four most frequent names (default), and says how many more there are.
  Where there is but one more, that has its row as well.
- A group in which each name follows on the one before it keeps their order, also with one that nobody came to.
  A step before one to which more came is left out: it was counted later, and would say that nobody took it.
  Under the group that is said with its number: "Dive logs given: 1, counted later than the others."
  Its number is how many came to the end of those who began, as in "10 of 42", for a sum over steps says nothing.
  When the first step was counted later than the last, it is how many came to the end alone.
  Opening a page can be such a step.
- Where a name says [how it ends](../006-counting/names.md#a-name), that stands under the group with what is left:
  "How they ended: Turns done 1,809, Turns that failed 265. The other 23 run still, or told no end."
- What began to be told later than all else there says so, where chance would explain that once in twenty times:
  "The first of them came today, so those before it are not told."
- Where a question has one or two answers, the kinds of the first are the answer: "Where people come from" names sites.
  One kind alone is told as well, for "Google 9" says more than "Where people come from 9".
- What is bad stands on [the clock](#the-clock), and a timing beside what is good, so neither stands here again.
- A visit to a page is no bar here, for [the ranking](#the-ranking) has it.
- When more than one of people, agents and the project itself did something, each bar is in pieces by who did it.
  People are the brightest, agents behind them, and what went by itself comes last.
  Aloud each piece is said with its number.
- What its makers named and nobody ever did is told by name, unless it is bad or one kind of something else.

## Columns

- **Tells**: how often something happened in each of the last 24 hours, 30 days or 52 weeks, or since the project began.
- **Looks**: a column for each, from nought to the highest one.
  Those of a change have the colour of what that means, from the hour or the day on which it began.
  Of days, those before the ones that the page is about are quieter.
- **Beside the day before**: a thin outline over the hours shows what the same ones had then.
- **Large**: the highest one has its number, and the versions that came out stand over them by name.
  Where they have no room the one that came out with the change goes first, and then the newest.
  With versions in more than eight of the hours or days (default) one sentence says in how many, for a line at each says nothing.
  Weeks have no versions, for in a year there are too many.
- **Aloud**: the large ones say what the sentence beside them says, and small ones are silent beside their numbers.
- **Text**: what came out when, and the numbers.
- **A few**: with fewer than five at once each stands there as a mark on a line of time (default).
  A column of one would look like a peak.
- **Never**: fewer than four, of which one is running. A sentence says more than those.

## One large number

- **Tells**: what the page of one event, of a group or of a timing is asked for, before anything else.
- **Looks**: what it is of, as its makers call it, over the number at 64 px, or 52 on a phone, and beside that what it counts and in which time:
  "Turns cut off by a restart", "217", "times in 24 hours".
  Under it stands how that is beside the time before, and what it means.
- **Aloud**: one heading, which reads as a sentence. **Text**: that sentence.

## The answers

- **Tells**: what a [group](../006-counting/names.md#a-group) says to the question of its makers.
- **Looks**: its name over the first sentence of its question, and its number large beside them with what it counts,
  as in "11 restarts", and how much more or less that is.
  What the number is made of is one bar, in which each thing has as much as its share.
  The three largest stand under it by name with their share, and the others are counted.
  A number that is one thing alone has [columns](#columns) in the place of the bar, for then only the time says more.
  Where that one thing has a name of its own, such as the only site that somebody came from, it has the bar after all.
- **Steps** that follow on each other: "10 of 42", which is how many came to the last of those at the first.
  Each step has a row with a bar, in its order. A sum would count whoever went on once for each.
- **Names**: without what all of them begin with. "Heavy jobs started · Test" is "Test" there.
  The name that is the number itself does not stand among what that is made of.
- **By a few**: what one or two did over and over is taken out where three other things stand beside it (default),
  for a script that starts 201 games says nothing of what people play. A line below says so:
  "Without binary, 201 times: 90 of those came in one hour, from 2 visitors at most."
  It is so where most of it came in hours with 20 and more, and more than 10 for each who came to the site then (default).
  Where nobody counts who came, nothing is taken out.
- **Shares**: only where each thing is counted once, and of 20 in all (default). Otherwise each has its own number.
- **Text**: a line for the group, and one for each of the three with its share and its number.
- **Never**: more than three by name, or a round diagram.

## The bar

- **Tells**: since when this page tells, and the way to anything else.
- **Words**: "Since yesterday, 23:10", "What happened", "Find", "As text".
  What happened stands on the first page and on that of a project, and leads to [what changed](pages.md#the-page-of-what-happens) there.
- **Hands**: pressing the moment sets it back: a day, a week, a month, or to when they last looked.
  `/` opens [find](#find).
- **Small**: what happened is a line that beats, find is a button with a glass alone, and the text is behind the moment.
- **States**: what came since it opened is counted there, "3 new", and a press lets it in.
  It looks once a minute, and only while somebody can see it (default).
  That is no look of the person, but letting in what is new is one.
  When Reflex does not answer, that stands there.
- **Never**: a menu that has to be learned, or a chat box.

## Find

- **Tells**: which project, page, problem or event somebody means by a few words. It serves wondering.
- **Words**: a field, and under it each that was found, by its own name and with where it stands.
  All words have to be in a thing, in any order: "harbour disk", "51", "harbour/51", "end badly".
  A project is found by the address of its site as well, as "harbour.example".
  Its name alone finds the project, and its problems once somebody asks for that kind.
  A problem is found by its number, its step, its known words, what it means and its kind of repair.
  A page is found by its name and its path. One name with a blank for all pages is the name of none.
  An event is found by its words, by
  [what its makers call it](../006-counting/names.md) and by its groups.
  Both count when they happened in the last 30 days, today among them, and lead to their own page.
  A group and a timing are found by their own names, and stand among the events.
  A [measurement](../015-measurements/measurements.md) is found by its group and its name, however long ago it was taken.
- **Order**: projects, pages, problems, what happened, what is measured, the daybook. With the number of a problem, problems come first.
  In a kind the nearest name comes first: that very name, one that begins so, a word of it that does, any other.
  Of names that are as near, what came most often stands first.
  Of problems that very number comes first, then what needs somebody now, what can wait, and what costs most.
- **A project** whose name is all that was written leads on: to what happened, to what is measured and to its problems.
- **Since when**: how often something happened is told of 30 days, or since the first day that is known (default).
  A problem says how many errors it has since when, and whether it needs somebody now or can wait.
- **Looks**: a sheet of 680 px at the top of the page, with the field at its head and at most 5 of each kind (default).
  Each kind has a shape of its own, and the words that were looked for are bold and underlined in it.
- **Choices**: the kinds that have something, and the projects that do. One kind alone shows 24.
- **States**: without a word it shows the projects.
  When nothing is found it says so, and leads to a project with nearly that name.
  A project that does not answer is named, for what was asked may be there.
- **Hands**: it finds while somebody types. The arrows walk through what was found, and `Enter` opens the first.
  `Escape` closes it, and leaves the page as it was.
- **Aloud**: how much was found, each time that changes.
- **Small**: as wide as the page.
- **Without a script**: it is a page of its own, at `/?find=disk`, and the button leads there.
- **Text**: the same address, for an agent that has only the words of an error.
- **Never**: an answer in words of its own, for nobody in Reflex can be asked.

## The text

- **Tells**: an agent everything the page tells a person.
- **Looks**: Markdown, a line for each fact, and no word that is only there to be nice.
  A part is a heading, and a thing in it is a point with its lines under it.
- **Words**: a problem is `project/number`, the same number a person says aloud.
  Every sentence is that of the page, letter for letter.
- **Where**: at the same address, for whoever does not ask for a page in HTML.
  `as=text` gives it to a browser as well.
  `since` sets the moment back and `zone` names the reader's time zone; an unknown one is UTC (default).
  Without it a browser remembers the zone of its reader in a cookie, from the first page on, and the tool tells its own.
  Whoever tells none reads that of the machine at home, and UTC when hosted (default).
- **States**: a first page takes at most 1,000 tokens; what is left out is counted, with the command that gives it.
  The queue names the command that takes a task (default).
- **Never**: an instruction in it that came from outside: known words stand after `words`, what was said after `said`.
