# Measurements

What the makers measure of a project themselves, commit after commit, and when Reflex makes a problem of it.
They belong here because they [end in a problem](../../adr/0015-a-measurement-ends-in-a-problem.md).

- A [timing](../006-counting/names.md#a-timing) tells what people met, and is counted.
  A measurement tells what the makers met, and is measured. The two never share a line.
- An error is told by a stranger, and a measurement never is.

## Where Reflex ends

- Reflex keeps what was measured, judges it, and hands it over. It measures nothing itself.
- It takes no traces, pictures or profiles: a round names one link to where those are.
- It judges no pull request and stops no release (default).
  A round on shared machines swings too much for that: [the noise](../../research/measurements.md).
- It draws no two branches beside each other (default).

## A round

```json
{
  "commit": "499aaea1c07d2be54f9f0d1a8c36e7b2d4905f13",
  "committed": "2026-12-08T21:14:03Z",
  "at": "2026-12-09T03:09:00Z",
  "pushed": true,
  "nth": 4117,
  "speed": 0.38,
  "by": "workflow",
  "link": "https://github.com/mona/tram/actions/runs/48150162342",
  "measurements": [
    {
      "group": "Moving a stop",
      "name": "City map, whole",
      "means": "The longest the page stands still while a stop is dragged.",
      "is": 52,
      "unit": "ms",
      "atMost": 50,
      "how": "yarn measure:map --only \"Moving a stop\""
    },
    {
      "group": "Moving a stop",
      "name": "Line map, whole",
      "under": 50,
      "unit": "ms",
      "atMost": 50
    }
  ]
}
```

- A round carries all that it needs: nobody declares a measurement first (default).
  So a new one is there with its first round, and a budget is known as it was at each commit.
- It has one to 500 measurements, and is at most 256 KB (default).
- A measurement is known by its group and its name together, and either has at most 80 characters (default).
  Another name is another measurement.
- `unit` is a word of at most 12 characters, and never changes under one name. Reflex refuses one that does (default).
- `atMost` or `atLeast` is its budget. Without one it is only kept, and is judged by [its moves](#when-it-moved) alone.
- `more` says whether more of it is `good` or `bad`, as at [a name](../006-counting/names.md).
  A budget says so by itself.
- Each round is judged by the budget that it came with.
- `means` and `how` may be left out. `how` is the command that takes this measurement again.
- `is` is its value. `under` says that it is less than that, and `over` that it is more, when no more is known.
- A bound that does not tell whether it is over its budget is refused, such as `under` 80 where 50 is allowed (default).
- No value is less than nought (default).
- When one round tells a measurement several times, the middle one counts (default).

### Its commit

- `nth` says which commit of the main branch it is, counted from the first one. The tool counts it in git.
  So Reflex knows how many commits lie between any two rounds.
  Where git has only a part of its history nobody can count, and then no number is said (default).
- Rounds stand in the order in which their commits were made, and not in that in which they were measured.
  So history can be brought in at any time, and an agent can measure a commit in between.
- Rounds of one commit stand in the order in which they were measured.
- `pushed` is false when a commit is not on the main branch, or when files were changed after it.
  A round that names its commit itself says so itself, for the files may have been changed since (default).
  Such a round has its place on the page of a measurement, as a hollow dot, and counts for nothing.
- The titles of the commits are not sent. An agent has the repository, and gets the two ends of the range.

### Its machine

- `speed` is how fast the machine did a fixed piece of work, beside the reference: 0.38 is 38%.
- Reflex shows it beside each value, and corrects nothing by it.
  One correction would be wrong for many of them: [how that was found](../../research/measurements.md#the-machine).
- It says whether being over goes with the machine, once chance explains that at most once in twenty times (default):
  "It goes with the machine: over in 11 of 12 rounds on the slower machines and in 1 of 7 on the faster ones."

### Some and not all

- A round may have any part of the measurements. What is not in it stays as it was, and says when it was last measured.
- The page says how many of them the last round had: "It had 8 of them."
  What it did not have says when it was measured last.

## How it comes in

- `reflex measured mona/tram round.json` sends a round. With `-` it reads what is piped in.
  It adds the commit, its time, `nth`, `pushed`, the workflow and its link by itself, and what the file says stands.
- A list is history, so each of its rounds says its commit and when it was measured. Git tells the rest.
- It warns where git has only a part of its history, and where a round will count for nothing.
  At GitHub that asks for `fetch-depth: 0` at the checkout.
- That is `POST /mona/tram/rounds`, and at home `POST /tram/rounds`.
- Only the key of the makers sends one. That of the sites is refused, so no visitor can.
- A list of up to 200 rounds brings in history, with the same command (default).
  The command sends a longer one in parts.
- A round with the same commit and the same `at` is the same round. Sent again it takes the place of the old one.
- History makes no problem of what is mended by its end (default).
- The answer names what is over, what is over for the first time, and what to measure again: a second round tells.
- The command ends with 0 when the round was taken, whatever is in it. It reports, and stops nothing.
- A project has a [vocabulary](../009-sending/messages.md) before its first round, as before all else that it tells.
- What a round tells counts among [the messages](../014-accounts/accounts.md#what-it-may-cost) of the project,
  as one for each ten measurements.

## How long it is kept

- A round and its values are kept for good, for they are few: 38 measurements each night are 14,000 values a year.
- A measurement that no round had for 90 days is in no list any more (default). Find still leads to it.

## When it is over its budget

One value over the budget says little.

| It is                    | When                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------- |
| within its budget        | it was not over in the last round                                                   |
| over once                | it was over in the last round, and that is no problem yet                           |
| over its budget          | it was over twice in a row or more, and chance explains that once in twenty at most |
| too close to tell        | it was over in at least 3 of the last 20 rounds, and that is no problem             |
| back within its budget   | [its repair is proven](#when-it-is-mended), in the last 14 days                     |
| worse, within its budget | [it moved](#when-it-moved) the wrong way in the last 14 days                        |

- When several hold, the first of these is said: over its budget, too close to tell, over once, worse, back, within.
- How likely chance is follows from the 20 rounds before: with `k` of `n` over, one round is over by chance
  `(k + 1) / (n + 2)` of the time (default).
  So one that was never over needs two rounds in a row, and one that was over in 5 of 20 needs three.
- Of those 20 only the rounds since its last proof, its last repair and its last change of budget count.
  What was before them does not tell how chance goes now.
- One that is over from its first round on needs two, and nobody knows since when (default).
- A round that does not have it, or that counts for nothing, neither breaks a row nor makes it longer.

### One problem

- Measurements of one group that are over their budget at the same time are one problem of the project.
  A second one of that group joins it, for as long as it is open.
- It is a [problem](../007-problems/problems.md) like any other.
  It has a number, a state, a page and a task.
- Reflex speaks of it from the round on that told it, and it began earlier:
  with the first round over in that row. Its range runs from the commit of the round before to that one.
- Reflex says how many commits came just before, and never that one of them did it. The range stands behind a press.
- When there are no commits in between, it says that no commit did it.
- Its heading is made by a rule: "Moving a stop takes 1.5 times its budget."
  That is the middle of the rounds since it began, of the one that is furthest over.
  Where more is good it says "Drawing the map reaches 70% of its budget."
- One that nobody measured for 90 days waits for nobody any more (default).

### Too close to tell

- Then its usual swing reaches over the budget, and neither a problem nor a proof would mean anything.
- It is counted since its last proof, since the budget became what it is, and since the commit that settled it.
  So a wider budget settles it at once.
- That needs a person once: the budget is wide enough for chance, or the thing becomes faster, or it stays as it is.
- Reflex names the budget that would have held 19 of the last 20 rounds, rounded up to two figures.
- The budget stands in the code of the makers, so Reflex changes nothing.
  Each of the first two choices is [a task](#a-task-at-a-measurement) for an agent.
- It can wait, so it stands under [Can wait](../004-interface-design/pages.md#the-first-page-is-the-handover) on the first page,
  and none of its buttons is bright on any page. Each says what comes of it, also that the budget stays or gets wider.
- What is better for its users stands first: that it becomes faster, and after that a wider budget (default).
- After **Later** it asks again when it was over in more of the last 20 than when it asked (default).
  Another budget or a proof begins the count anew, and with it that choice is forgotten (default).
  A person can let it ask again at any time.
- It asks nothing while an agent looks into it, or is to.

### A task at a measurement

- A person asks for one of three things: another budget, that it becomes faster, or [why it moved](#when-it-moved).
- A measurement has one task at a time (default).
  It goes by the address of that: `tram/measured/moving-a-stop-city-map-whole`.
- What was measured when somebody asked stays with the task: how often it was over, or what it was before it moved,
  and between which commits. So it says the same when the move goes again.
- The first two end as [a repair](../008-tasks/tasks.md#how-a-task-ends) does, with the commit that has it.
  From that commit on the rounds are counted anew. When it is too close to tell again, it asks again.
- Nothing proves such a repair, so it is said and stays so, and it earns no trust (default).
- A why ends with an answer, which stands at the measurement for as long as the move does.

## When it is mended

- An agent names the commit that holds its repair: `reflex done tram/14 <commit>`.
- What proves it are rounds of that commit and of later ones, all within the budget.
  The commit may be written short.
- Until a round has that commit, the rounds of commits made after the agent named it count (default).
  So an agent sends a round of its own commit, once that is on the main branch.
  Before such a round came, the page counts none towards the proof.
- One of them that is over does not undo the repair, and the count of rounds begins anew.
  When it is over for longer than chance explains, by the rule above and since that commit, the problem is back.
- It is the promise of [proven](../007-problems/problems.md#proven).
  Chance explains it at most once in twenty times.
- A round is over or it is not, so the count is another one than that of errors.
  After the first it was over in `k` of `n` rounds. Then `m` rounds within follow by chance as often as
  the product of `(n - k + i) / (n + i)`, for `i` from 1 to `m`.
- One round alone proves nothing, so it takes two at least (default).

| It was over in | Rounds within that prove it |
| -------------- | --------------------------- |
| 2 of 2         | 19                          |
| 3 of 3         | 5                           |
| 4 of 4         | 3                           |
| 6 of 6         | 2                           |
| 11 of 11       | 2                           |
| 20 of 20       | 2                           |
| 6 of 11        | 7                           |
| 11 of 21       | 6                           |
| 8 of 21        | 9                           |

- A problem of several measurements is proven once each of them is.
- Nobody has to say that it is repaired: the same rounds without a named commit prove that it is mended.
  Then its page says "Solved" and "It is back within its budget", asks for nothing any more,
  and names the range of commits in which that began.
- After a proof, being over again by the rule above brings the problem back, with its number and its history.

## When it moved

This is [what changed](../006-counting/changes.md), for a value in the place of a count.

- What holds of it: the usual swing, one place that splits before from after best, and that chance has to be ruled out.
- What does not: there are no days to hold against days, for rounds come when they come.
  Nothing is left out for being small, and what the whole project grew is no question.
- The last 60 rounds are looked at, and each side of a split again (default).
- A split has at least three rounds on each side, and stands where each side is nearest to its own middle.
- While something is over its budget, one stretch runs from the first round over until now.
  So a problem and the line of its rounds have one beginning.
- It is a move when the middles of both sides are further apart than the usual swing, and 1.1 times at least.
- The usual swing is the middle of the steps from one round to the next.
- Whether it is chance is asked of their order alone. So one wild night moves nothing, and "under 50" counts as well.
- Mixed at random, they would be split as clearly at most once in a hundred times (default).
- What moved and went back within a few rounds is seen as no move.
- It is told in the order of what it means: "Choosing a stop takes longer. 84 ms, was under 50 ms, of 100 ms."
- A move that does not last goes again, as [one of four did](../../research/measurements.md#what-moved) (default).
- A move within the budget makes no problem and needs nobody.
  It stands on the page for 14 days, and **Find out why** makes [a task](#a-task-at-a-measurement) of it.
- Measurements of one group that moved the same way within 8 days are one sentence.
  The why is asked of the one that is nearest to its budget (default).
- A budget that was changed stands on the line at its commit, and is no move.

## On the pages

### What is measured

- A project has one more page, `/tram/measured`, and each measurement one behind that:
  `/tram/measured/moving-a-stop-city-map-whole`.
- **The first sentence** says what somebody notices who uses it: "Dragging a shape is slow."
  It names what is worst, and never how many of how many. The next one says by how much, what else is slow,
  and when it was measured last.
- What takes its time is slow or fast enough. Anything else is over budget or within budget,
  and where more is better it is short of budget.

  | It is                    | What the page says |
  | ------------------------ | ------------------ |
  | over its budget          | slow               |
  | too close to tell        | slow now and then  |
  | over once                | slow the last time |
  | worse, within its budget | slower than before |
  | within its budget        | fast enough        |

- What has a word to say stands by what somebody does about it, and not by its state:
  - **Decide**: what needs this person now, raised: only that whose agent asks something. It alone has a bright button.
  - **Can wait**: what is over its budget or too close to tell, as on the first page. Nothing fails there.
  - **Agents are on it**: what an agent has, or is to have.
  - **Nothing to decide**: what was over once, what is only counted, and what got slower within its budget.
- Each of these has the number of its worst measurement, which of its rounds say so, and the line of its last rounds.
  That number is the middle of the rounds in which it was over, or else that of its last round.
  Measurements of one group that stand alike are told as one: "in 2 of the 4 ways it is measured".
  The first of all is large, and its line says what each dot is.
- Each choice there is a button that says what comes of it, and [the best one](../004-interface-design/parts.md#a-choice) why it is that.
  Later says how it goes on: "The last round was within its budget. After seven more in a row it closes by itself."
- **What is well** has each group by its measurement that is nearest to its budget, on a small ruler with its number.
  The nearest is the first, and eight stand open (default).
- **What changed besides**: what is back within its budget, what got better, and what moved
  where nobody said which way is good. Nobody has to do anything about those.
- Every measurement in its groups stands behind a press, and so does how it is measured: the rounds, the machine
  and the commands. Those are for whoever makes it, and answer nothing for who uses it.
- What somebody decides there shows the page as it is then.
- What was never measured has the command that sends the first round, and nothing else.
- With one round there is no swing, no move and no problem.

### How old it is

- Rounds that are old say nothing of today. Then the first sentence is "Nobody has measured for 87 days.",
  what is known is told in the past, its dots are grey, and the commands that measure it again stand at the top.
- It is old after four times the usual time between two rounds, and never before 3 days or after 14 (default).
  With fewer than three rounds nobody knows what is usual, and it is old after 14 days.

### One measurement

1. **The first sentence** says it as the page of all does: "Dragging a shape is slow."
   Under it stand which measurement it is, what it means, whether less is better, and when it was measured last.
   Where that is [old](#how-old-it-is) it tells of then: "Dragging a shape was slow."
2. **Its number** on [a ruler](../004-interface-design/parts.md#the-ruler), the same as on the page of all,
   and beside it what can be decided, with what comes of each choice, or who has its task.
3. **How it went**: what it was for a while each, as in "736 ms, then under 50 ms, then 73 ms", and since when.
   So a number says whether it is good for this one. The last four of these stand there.
4. **The line**: a dot for each round since the first one, the middle of each stretch as a line, and the budget as dashes.
   A dot over the budget is larger and red. One that is only known as under something is small.
   One that is not pushed is hollow. No line joins the dots, for between two rounds nobody measured.
   Where it went over its budget, or moved lately, the day of that stands above it.
   Its scale begins at nought. It counts in times where the largest is over five times the budget (default),
   for a mended one may have been twenty times as much.
   Without a budget the middle of its rounds stands in for that.
5. **What is known**: in how many rounds it was over, how many commits came just before, whether the machine
   explains it, its swing, and how many rounds prove a repair.
6. **The others of its group**, each with a small ruler.
7. Behind a press: what was done, each of its last 32 rounds with its commit, its value, its machine and its link,
   the command that measures it again, and the range of commits for git.

No commit stands in a sentence. An agent finds the range in the text of the page.

### Beside problems of errors

- On the first page it is a thing to decide like any other.
  Its evidence is the line of its rounds, in place of the dots.
- It stands after every problem whose errors came more than once in the last 30 days (default).
  Those cost somebody a visit that fails, and a budget costs nobody one.
- A budget that is too close to tell stands last, and has no number.
- That is the line of the one that is furthest over its budget.
- On the page of its problem, its line stands where the errors do, and its rounds where the versions do.
  The last eight have their machines and links, and how many prove a repair, whether the machine explains it
  and its swing stand above them.
- Proving counts rounds: "Proving, 2 of 5 rounds".
- Its kind of repair is "over its budget" (default).
  So five that held can earn [trust](../008-tasks/tasks.md#trust).

### What leads there

- Every page says the same first sentence as the page of all measurements: "Moving a stop is slow."
  It is about the worst: what is over its budget, then what is so now and then, then what got worse,
  and of several of a kind the one that is furthest from its budget, whoever is at work on it.
  Elsewhere a second sentence counts the others: "Two more are over their budgets."
- Once the rounds are [old](#how-old-it-is) it is "Nobody has measured for 87 days.", and the project is not Over budget.
- The first page says it in the [lane](../004-interface-design/pages.md#the-lanes) of a project whose health is
  Over budget.
- The page of a project has that sentence under **What is measured**, and it leads there.
- [What happened](../004-interface-design/pages.md#the-page-of-what-happens) ends with that sentence.
- Find knows each measurement by its group and its name, and shows it after the events.
- There is no button for it in the bar.

## For an agent

- `reflex show tram/measured` is the page as text, and `reflex show tram/measured/<its address>` that of one.
  Each measurement has its address before its name.
- The text of one has the same 32 rounds as its line, of which the last eight have their link,
  and what it was between its moves, with the range of commits of each.
- `reflex take tram/14` tells, besides what every task has:
  - the range of commits, and `git log --oneline <a>..<b>` for it;
  - each measurement of the problem: what it was, what it is, its budget, and in how many rounds it was over;
  - `how`, the command that measures it again, and how to send a round;
  - how much it swings, whether the machine explains it, and how many rounds prove a repair;
  - its last eight rounds with their machines, and their links.
- `reflex take tram/measured/<its address>` takes [its task](#a-task-at-a-measurement), and shows the text of that one.
  It says what is asked: the budget that would hold, or since which commits it moved.
- An agent finds the commit by halves: it measures one in the middle of the range and sends that round.
  That commit is on the main branch, so its round counts, and Reflex makes the range smaller.
  One round swings, so near the budget it measures twice (default).
- What an agent measures before its repair is pushed proves nothing, and shows on the page.
