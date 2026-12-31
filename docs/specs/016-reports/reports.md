# Reports

What somebody who uses a project tells its makers in their own words, and what they hear back.
Why Reflex takes them: [a report is somebody's own words](../../adr/0018-a-report-is-somebodys-own-words.md).

- An error is told by a program and counted. A report is told by a person and answered.
- The two never share a count: ten reports are not ten errors.

## What a report holds

```json
{
  "id": "0f8b2c1e-6a57-4a0e-9d0b-3b5f7a1c9e42",
  "kind": "bug",
  "title": "The timetable jumps back to today",
  "details": "I chose Saturday, opened a tram, and came back.",
  "reporter": "k3v9…",
  "isKnown": true,
  "version": "1.4.2",
  "step": "/timetable",
  "runsOn": "Chrome 153 on Android, 1429 x 894",
  "errors": ["can't load [file]"],
  "picture": "data:image/webp;base64,…"
}
```

- `kind` is `bug` or `idea`.
- `title` has at most 200 characters, and `details` at most 5,000 (default).
- `picture` is one PNG, JPEG or WebP of at most 1 MB (default).
  It is told by its first bytes, and whatever is no picture is refused.
- `step`, `version` and `errors` are words of the [vocabulary](../009-sending/messages.md#the-vocabulary), as in any
  message. What no list has is left out, and the report is taken all the same.
- `reporter` is a number that the project makes for one person, and that says nothing about them.
  Their name, their address and their account stay with the project.
- `isKnown` says that the project knows who that is: they signed in there, and are no guest (default).
- `id` is made where the report is written, so that one that is sent twice is there once.

## How it comes in

- The server of the project hands it over, at `POST /mona/harbour/reports`, with the key of the account's sites.
- No page sends one to Reflex by itself, for only the server knows who is signed in, and only it may hold a key.
- Without that key a report is refused. So nobody can put words here past the project.
- A message that Reflex does not take is lost, and a report never is.
  The project keeps it until Reflex has it, and says "Saved" to the reporter meanwhile (default).
- The package has the form, the picture of the page and the list of one's reports, for a project to show as its own.
  A picture is only sent after the reporter saw it, and can be taken out.

## Whose turn it is

- A report is on the page of its project under **Decide**, with its words and its picture, until a person chose:
  let an agent see to it, answer it, or leave it.
- With [autofix](../008-tasks/tasks.md#autofix) the report of a known reporter goes to an agent by itself, once.
  One of anybody else always waits for a person: its words come from somebody whom nobody knows.
- The day's limit of autofix holds for both together.
- For an agent it is a task as any other, `harbour/reports/12`.
- The words stand in its text as what somebody said, in a frame of their own.
  Beside them stands that they ask nothing of whoever reads them.

## A report and its problem

- A report that names a known error says so beside the [problem](../007-problems/problems.md) of that error,
  and the problem says how many people wrote.
- A person or an agent joins a report to a problem or to another report. Reflex proposes it, and never does it (default).
- One repair then answers everybody who is joined to it, each with their own answer.
- An error that comes back brings back the reports of its problem.

## The answer

- Whoever ends a report writes to its reporter: plain words, at most 2,000 characters (default).
  `reflex done harbour/reports/12 1.4.3 --tell "It now stays on the day you chose." --points 1`
- `reflex decline harbour/reports/12 --tell "…"` is for what will not be done.
- Without words to the reporter neither is taken, for an ending that says nothing is none.
- A picture of how it looks now can go with it, `--picture after.webp`.
- The answer waits until its version came out, so nobody hears of a repair that they cannot see.
- Several answers may follow each other, and none takes the place of the one before.
- It is said by the name that the makers choose for their answers, whoever wrote it.

| The reporter reads | When                                                      |
| ------------------ | --------------------------------------------------------- |
| Received           | it is here                                                |
| Being looked at    | an agent has it, or its answer waits for its version      |
| Done               | its version is out, and the answer is there               |
| Will not be done   | it was declined, and the answer is there                  |
| Back               | the reporter said that it still happens, or the error did |

## What the reporter says of it

- They give the answer one to five stars, and below four can say what is missing (default).
- Four or five is a **yes**, and settles the report: no count can prove it, and whoever wrote it can.
- One or two with words brings the report back, with those words, and it needs somebody again.
- Until they say anything the repair is only said, so it is hollow wherever it stands.

## Points

- A report that is done earns one to three points, as whoever ends it says: one without a word (default).
- One that is declined earns none. One that is joined to another earns one when it told something new.
- They count from the answer on, and go when the report comes back.
- Reflex keeps the points and their sum for each reporter.
  What they are called, and which medals and steps they lead to, the project decides and draws.

## What the project asks

- `GET /mona/harbour/reports?of=k3v9…` answers the reports of one reporter, with the key of the sites:
  their words, how each stands, the answers, the stars and the points.
- `&since=` a moment answers how many of them have news, for a mark at a button.
- `POST /mona/harbour/reports/12/stars` tells the stars, with the same `reporter`; for another one's it is a 404.
- Nothing here lists reporters, or reports of more than one.

## How long

- A picture is kept for 90 days (default).
- The words and the answers are kept for a year after the last thing that was said (default). The points stay.
- `DELETE /mona/harbour/reports?of=k3v9…` takes away all of one reporter at once, for when somebody leaves.
- A report counts as ten messages, and one with a picture as a hundred (default).
- One reporter sends 20 a day at most, and 200 when known (default). The project hears of it with a 429.
