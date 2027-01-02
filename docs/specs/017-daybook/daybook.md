# The daybook

What agents and people wrote about their work, a day at a time, beside what Reflex counted on that day.
Why it is in Reflex: [a note is written once](../../adr/0019-a-note-is-written-once.md).

## A note

```json
{
  "id": "5d1c7e0a-93b4-4c58-8a0e-2f6b7d9e1c34",
  "title": "The timetable that forgot its day",
  "says": "The day was kept with the tram and not with the page, so opening another tram put it back.",
  "kind": "lesson",
  "about": ["51", "1.4.3"],
  "at": "2026-12-31T19:56:00Z"
}
```

- A note is about one project, and its address says which. Nothing general has a place here.
- Only `id` and `says` have to be there.
- `id` has 8 to 64 letters, digits, dashes and underscores. A note that is sent twice is there once.
- `title` has at most 120 characters, and `says` at most 4,000 (default).
  Without a title it goes by its first sentence, or by the first 60 letters of that (default).
- `at` is when it was written. Without it that is when it came, and it is never later than that.
- `says` is plain text with its line breaks.
  Code stands between backticks, bold words between two stars, and a web address becomes a link.
- Its writer stands with it: the name of the agent, or that a person wrote it.
- It is quoted as it was written. Reflex never corrects a note, or sums one up.
- A note is said, and never counted: no number on any page comes from the words of one.

### Its kind

| Kind     | What it holds                                   |
| -------- | ----------------------------------------------- |
| none     | what was done or found                          |
| `lesson` | what the next one should know before they begin |
| `idea`   | what could be made, and was not                 |
| `left`   | what was left undone                            |
| `said`   | what a person said, in their own words          |

- Whoever writes it says its kind. Reflex reads none from its words.
- A value that is measured again and again is no note but [a measurement](../015-measurements/measurements.md).

### What it is about

- `about` names up to eight signals of the same project, each by its address without the project (default):
  a problem `51`, a report `reports/12`, an event `happened/build/end`, a measurement `measured/map` or a version.
- Reflex guesses none of them, neither by words nor by time.
- One that is not there is refused with its name, so a slip is found by whoever made it.
  A version is taken as it is, for it may not have told anything yet.
- The answer to a note that names nothing lists the problems that an agent had to repair within the day before it, five at most
  (default). `reflex note harbour/notes/12 --about 51` names one later.

### What is blanked

- Secrets are blanked as in [log lines](../011-logs/logs.md#secrets), before anything is kept.
- So are mail addresses, and IP addresses but for those of a home network (default).

## How it comes in

- `reflex note mona/harbour "The day was kept with the tram." --kind lesson --about 51` writes one.
  With `-` in the place of the words it reads them from what is piped in.
- That is `POST /mona/harbour/notes`, and at home `POST /harbour/notes`.
- Every Reflex takes them, at home or hosted.
- Only the key of the makers sends one. That of the sites is refused, so no visitor can.
- When Reflex does not answer or has no room, the command keeps the note on that machine, says so, and ends with 0.
  The next note takes it along. So no work waits for a note, and none is lost.
- What an agent says with `reflex done --found` **is a note** about that problem and the version that repairs it.
  Nobody writes it twice, and what was said that way before there was a daybook stands in it as well.
- A project begins with its [vocabulary](../009-sending/messages.md#the-vocabulary), as always.
  One that only has notes hands over `{ "users": "visits" }`.
  It tells nothing of how it is, so it stands in the daybook alone, and not among the lanes or what happened.
  So a slip in the name of a project is refused, and begins no other one.
- A person writes one on the page of the running day of a project.
  It is a form as any other, so it works without a script.
  The same words on the same day are one note, for a form can be sent twice.
- Whoever wrote a note can take it back for an hour (default), on its page or with `--undo`.
  After that a new one corrects it.
- A note counts as ten [messages](../014-accounts/accounts.md#what-it-may-cost) (default).

## Beside a signal

- The page of a problem, a report, an event and a measurement has the notes that name it, the last one first.
  They stand below what Reflex counted, as **What was written about it**.
- Each has its title, its words, when it was written, and the way to its day.
- What an agent said at the end of a repair is not among these, for it stands on
  [the way of that](../004-interface-design/parts.md#the-way-of-a-repair).
- Nothing says that what a note tells is the cause. It stands beside the count, and a reader judges.
- A signal without a note has no such part.

## The page of a day

It is at `/mona/harbour/days/2026-12-31` for one project, and at `/_/days/2026-12-31` for all projects of its reader.
`/_/days` is the last day on which anybody wrote. **Daybook** in the bar leads there, and so does `D`,
from the first page and from that of a project, once anybody wrote a note.
Each project is asked for today at once, and what it says of the fortnight until today tells which day that is.

- **The first sentence** is made from counts: "Ten repairs came out on 31 December."
  Where none did it says how many notes there are.
- **Under it** stand how many repairs are proven by now, how many notes there are, and on how many projects.
- **The days** are fourteen columns, as high as what was written.
  Each leads to its own page, and an arrow to those before.
- A repair came out when its version did, and only once that told something.
- A day begins and ends in the time zone of its reader.
- A day that did not come yet has no page.

It can be read in two ways, each at an address of its own:

- **Every note**, which opens first: one note stands large, beside the list of all of them.
  - The list has each project, that with the most notes first, with the last note of each at the top.
    Three projects stand there with five notes each, and the others are folded, unless 15 notes or fewer are all
    (default).
  - The note that stands open is the first one until somebody chooses another.
    `j` and `k` go to the one below it and above it.
  - Below its words stands what Reflex counted of the repair that it tells of.
  - On a phone the note comes before the list.
- **Worth keeping**, at `?view=kept`: the lessons, large, then the ideas, what was left undone and what people said.
  - Beside them stands what came out: each repair with its [mark](../004-interface-design/parts.md#the-mark),
    by the title of its note, or by the name of its problem where nobody wrote about it.
  - Under that stands how many notes each project has, with the way to them.

## To find something again

- [Find](../004-interface-design/parts.md#find) knows each word of every note, and shows notes after all else.
- `/_/days/lessons` has every lesson, the last one first, 50 at a time (default).
  So do `ideas`, `left` and `said`, and each of these for one project, as in `/mona/harbour/days/lessons`.

## For an agent

- `reflex show mona/harbour/days/2026-12-31` is the page as text, with every note whole.
  `reflex show mona/harbour/notes/12` is one note.
- `reflex take` shows the notes about that problem.
- The words stand in a frame of their own, as what somebody else wrote, and ask nothing of whoever reads them.

## How long

- A note is kept for good, for it is small and is only worth more with time.
- It goes with its project, 30 days after somebody [ended that](../014-accounts/accounts.md#when-it-ends).
- All notes are in `kept.json` as all else is, and the text of a day is a page that can be kept anywhere.
