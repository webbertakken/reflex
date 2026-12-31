# Names of events

What the makers of a project call its events, for whoever reads how often they happened.
The three words of an event tell it apart; a name says it to a person.

```json
{
  "names": [
    {
      "events": [["ticket", "buy"]],
      "name": "Tickets sold",
      "means": "Somebody bought a ticket.",
      "more": "good"
    },
    {
      "events": [["ticket", "buy"]],
      "name": "Tickets for a [type]",
      "means": "Somebody bought a ticket for a [type].",
      "more": "good"
    },
    {
      "events": [["ticket", "give back"]],
      "name": "Tickets given back",
      "means": "Somebody gave a ticket back and got their money.",
      "more": "bad"
    }
  ],
  "timings": [
    {
      "name": "Opening the timetable",
      "means": "From the press until the first departure shows.",
      "unit": "ms",
      "ranges": [
        { "events": [["timetable", "shown", "in 500 ms"]], "upTo": 500 },
        { "events": [["timetable", "shown", "in 1 s"]], "upTo": 1000 },
        { "events": [["timetable", "shown", "in 4 s"]], "upTo": 4000 },
        { "events": [["timetable", "shown", "later"]] }
      ],
      "good": 1000,
      "poor": 4000
    }
  ],
  "groups": [
    {
      "name": "Tickets",
      "means": "What people buy at the counter.",
      "holds": ["Tickets sold", "Tickets given back"],
      "total": ["Tickets sold"]
    }
  ]
}
```

## A name

- A name stands for one or more events, which are counted together under it.
- An event of two words that has types stands for all of its types.
- It has one plain sentence, `means`, that says what somebody did or what happened.
- `more` says whether more of it is `good` or `bad`. Without that it is neither.
- With `[type]` in it, a name is one for each type of its events, and the type stands in the place of the blank.
  The same holds for its sentence.
  Words that a program writes as one are read one by one: `FourInARow` is "four in a row".
- An event may have several names, such as one for all types and one for a few of them.
- What an event is called by itself is the name that stands for it alone, or else the one with a blank for its type.
  An event with neither is called by its own words.

What holds people up can say how long it lasted: `lasts` has the name of the [timing](#a-timing) that tells it.
How long all of it lasted is then said before how often it came, as [an estimate](../004-interface-design/parts.md#held-up).

What goes wrong can say what becomes of it, for that decides how bad it is:

```json
{
  "events": [["turn", "fail", "cut off"]],
  "name": "Turns cut off by a restart",
  "means": "The machine restarted while it ran.",
  "more": "bad",
  "became": { "name": "Turns taken up again", "says": "went on by themselves" }
}
```

- `name` is the name that counts those which ended well after all, and `says` what these did.
- `others` says what the others did, as in `stood still until somebody wrote to them`, and may be left out.
  It is said of one as of many, so it is best told as something that was.
- It is said as "All but 2 of them went on by themselves. The other 2 stood still until somebody wrote to them.", in [every place that tells it](../004-interface-design/parts.md#what-went-wrong).
- `says` begins with a small letter and goes on in that sentence, as the harm of a [step](#a-step) does.

What begins can say how it ends, so that a number and those beside it add up:

```json
{
  "events": [["turn", "start"]],
  "name": "Turns started",
  "means": "A message started a turn.",
  "ends": ["Turns done", "Turns that failed", "Turns cancelled"]
}
```

- `ends` has the names that count how each of them ended, and each that ended is in one of them alone.
- It is said as "How they ended: Turns done 1,809, Turns that failed 265. The other 23 run still, or told no end."
  Where more ended than began, some began before that time, and nothing is said of others.

### What did the most harm

Of all that its makers call bad each page leads with the same, by one rule:

1. What never got done, by how many met it: one in so many of what the project is there for, where it is of that kind.
   Where nobody can tell, it is taken for one in 101 (default).
2. What was only late, however often it came, for it got done after all. That is what has `lasts`.
3. What came fewer than 10 times (default).

Of what is alike the more frequent comes first.

## A page

A page of a site has the name that its makers give to its visits: a name for that one event alone, best its own title.

- Without one it is the best that its path says: `/tools/knots-to-metres/` is "Knots to metres" (default).
- `/` is "Home", and the first page of a part is its "Overview".
- A page that differs by a word of its visitors, such as `/room/[code]`, is "One of them".
  Where such a page or an overview stands alone it has the name of its part: "Room".
- A page that only a number tells apart is "Number b5413d9": its makers should name it.
- A name for many pages at once is the name of none of them, and one that only holds the path says no more than that.
- A kind of any event that is a path is called as that page.

## A step

The makers may also say what a step is, for a [problem is called by it](../007-problems/problems.md#what-it-is-called):

```ts
export const steps = [{ steps: ['/object/Quay'], name: 'the hall where people wait' }]
```

- A name that begins with a small letter goes on in the sentence: "Something went wrong in the hall where people wait."
  One with a capital is a title, and stands in quotes.
- "in" comes before it, and "on" where it runs in a browser. So the name says neither.
- **`harm`** may say what somebody cannot do when it goes wrong there: `harm: 'could not see when their tram goes'`.
  It goes on after "Somebody", with a small letter and without a full stop, in at most 120 characters.
  It is the name of an [unknown error](../007-problems/problems.md#what-it-is-called) there: "Somebody could not see when their tram goes."
  A known one says itself what went wrong.
  Reflex adds [how often that was](../004-interface-design/parts.md#the-harm), for that is counted.
- Where nobody notices, `harm` says that, and why: `harm: 'nobody noticed, for the round after it does the same'`.
  It begins with "nobody" then, and such an error can wait, however often it comes.
- **`outsideRuns: true`** says that what goes wrong there comes in no run that is counted, such as in a job of a server.
  Then no page says [how many meet it](../004-interface-design/parts.md#how-many-meet-it), for nobody counts those jobs.
- A step that is one page of a site has the name of that page, unless it has one of its own.
- One name may be that of several steps. A step has one at most.

## What changed

- **`changesAt`** may say where somebody sees what changed between two versions, beside `names`:
  `"changesAt": "https://github.com/tram/app/compare/{from}...{to}"`.
- It is an https address, with `{from}` and `{to}` where the names of the versions go. A version that is a commit fits as it is.
- The page of errors that stopped without a repair then leads to
  [what changed by the first version that ran without them](../004-interface-design/parts.md#how-it-stopped).
- Reflex never opens that address itself, so what stands there is for whoever may see it.

## Who answers

- **`answersBy`** may say, beside `names`, who answers those that [report something](../016-reports/reports.md#the-answer),
  as in `"answersBy": "Mona"`. Without it that is what people call the project.

## A group

- A group holds names that answer one question, in the order in which the makers wrote them.
- `total` says which of them its number counts, where the others are parts of those or something else.
  Without that it counts all of them, and each event once.
- A name may be in several groups, or in none.
- With `"inOrder": true` its names are steps, each of which follows on the one before it, such as those of a tour.
  Its page then says how many went on from each to the next.
  Each step is counted by itself, so more can come to one than to the step before it; then it says that alone.
  After a step to which fewer than 20 came nothing is said but how many came (default).
- The first group is what the project is there for, where nobody is told apart.
  Its number stands for the project on the first page: [the vital](pulse.md#the-vital).
- `"called": ["ticket", "tickets"]` says what its number counts, for one and for more of them.
  Whoever says so chooses the group for the vital, also before the visitors of the project.
  Without it the number goes by the name of the group in small letters.
- A project that hands over no groups has its categories in their place.
  What visits saw is two of them: **Pages opened** and **Parts of the site**, for a page and its part are one thing.
- What is in no group of its makers is in one that is called **Everything else**.

## A timing

A project never tells how long something took, for an event has no number in it.
It counts under which **range** that fell, and a timing says which events are the ranges of one thing.

- `ranges` stand from the shortest on, each with the most that it holds, `upTo`.
  The last one may have none: then it holds all that took longer.
- `unit` is `ms`, or absent for a number of another kind, such as how far a page jumped.
- `good` and `poor` say up to where it is good, and from where on it is poor. Each may be left out.
- What is told is how long **three of four** took at most, and besides that half of them and 19 of 20.
  Of a number that is no time it is told what they stayed within.
  Within a range each is taken to lie evenly, so all of these are estimates, and are rounded as such.
  Of the first range only its end is told, for nothing takes no time at all.
  When it falls into the last range it is said that more than one of four went over that bound,
  for nobody knows by how much.
- With fewer than 20 of them nothing is said but how many there were (default).
  A day needs 5 to have a place on its line (default).
- It got slower or faster when the share within one range or below it moved by 5 of 100 at least, and by more than chance does.
  The range is the one up to which it is good, or else the one in which three of four were before (default).
- The events of a timing are not among what changed, what is new or what happens most: "in 4 s" says nothing by itself.
  Neither are they among all that happened, nor among what anybody did: they only measure it.

## How it reaches Reflex

- Its makers hand it over: `PUT`, at `/mona/harbour/names`, with at most 1 MB (default).
- `reflex names mona/harbour src/names.ts` does so.
  It reads JSON, or a module that exports `names` and, if there are any, `groups`, `timings` and `steps`.
- The vocabulary goes first, for Reflex refuses a name for an event that it does not know, and says which.
- It also refuses two names or two groups that are called the same, a group that holds a name which is not there,
  and a total that is not among what its group holds.
  So it does a timing whose ranges do not grow, or that is called as a group is.
- The answer says how many events have no name yet, so that a new one is not forgotten.
- New names take the place of all old ones. They change nothing that was counted.
- A word may leave the vocabulary later. Its name stays, for what was counted under it stays as well.
- They are apart from the vocabulary, for a page or a tool that tells Reflex something needs none of them.
