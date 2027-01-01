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
- `at` is when it was written. Without it that is when it came, and it is never later than that.
- `says` is plain text with its line breaks. Code stands between backticks, and a web address becomes a link.
- Its writer stands with it: the name of the agent, or that a person wrote it.
- It is quoted as it was written. Reflex never shortens, corrects or sums up a note.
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
  a problem, a report, an event, a measurement, a timing or a version.
- Reflex guesses none of them, neither by words nor by time.
- One that is not there is refused with its name, so a slip is found by whoever made it.
- The answer to a note that names nothing lists the problems that are open or were repaired on that day, five at most
  (default). `reflex note --about` adds one to a note that is there.

### What is blanked

- Secrets are blanked as in [log lines](../011-logs/logs.md#secrets), before anything is kept.
- So are mail addresses, and IP addresses but for those of a home network (default).

## How it comes in

- `reflex note mona/harbour "The day was kept with the tram." --kind lesson --about 51` writes one.
  With `-` in the place of the words it reads them from what is piped in.
- That is `POST /mona/harbour/notes`, and at home `POST /harbour/notes`.
- Every Reflex takes them, at home or hosted.
- Only the key of the makers sends one. That of the sites is refused, so no visitor can.
- When Reflex does not answer, the command keeps the note on that machine, says so, and ends with 0.
  The next command sends it first. So no work waits for a note, and none is lost.
- What an agent says with `reflex done --found` **is a note** about that problem, with the version as its second signal.
  Nobody writes it twice.
- A project can begin with a note, before its [vocabulary](../009-sending/messages.md#the-vocabulary).
  It then waits for no message and has no health, as it has told nothing that could fail.
- A person writes one on the page of the day. It is a form as any other, so it works without a script.
- Whoever wrote a note can take it back for an hour (default). After that a new one corrects it.
- A note counts as ten [messages](../014-accounts/accounts.md#what-it-may-cost) (default).

## Beside a signal

- The page of a problem, a report, an event, a measurement and a timing has the notes that name it, the newest first.
  They stand under what Reflex counted, as **What an agent wrote about it**. Three stand open (default).
- Each has its title, its words, when it was written, and the way to its day.
- Nothing says that what a note tells is the cause. It stands beside the count, and a reader judges.
- A signal without a note has no such part.

## The page of a day

It is at `/mona/harbour/days/2026-12-31` for one project, and at `/_/days/2026-12-31` for all projects of its reader.

- **The first sentence** is made from counts: "Ten repairs came out on 31 December."
  Where none did it says what began, and without that how many notes there are.
- **Under it** stand how many repairs are proven by now, how many notes there are, and about how many projects.
- **The days** are columns, as high as what was written. Each leads to its own page.
- **What came out**: each repair of that day with its [mark](../004-interface-design/parts.md#the-mark), and its note
  where it has one. Without one it has the name of its problem.
- **What is worth keeping**: the lessons, then the ideas, then what was left undone and what somebody said.
- **All notes** of that day stand behind their project, with how many there are.
- A day begins and ends in the time zone of its reader.
- A day on which nothing was written and nothing came out says so, and leads to the one before that had something.

## To find something again

- [Find](../012-command-line/commands.md) knows each word of every note, and shows notes after problems and events.
- `/_/days?kind=lesson` has every lesson, the newest first, 50 at a time (default). So it is for each kind.

## For an agent

- `reflex show mona/harbour/days/2026-12-31` is the page as text, with every note whole.
- `reflex take` shows the notes about that problem, and the five newest lessons of its project (default).
- The words stand in a frame of their own, as what somebody said, and ask nothing of whoever reads them.

## How long

- A note is kept for good, for it is small and is only worth more with time.
- It goes with its project, 30 days after somebody [ended that](../014-accounts/accounts.md#when-it-ends).
- All notes are in `kept.json` as all else is, and the text of a day is a page that can be kept anywhere.
