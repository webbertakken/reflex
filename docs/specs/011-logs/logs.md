# Logs

Whole lines that a project wrote about itself.
Only a Reflex [at home](../003-system-architecture/architecture.md#at-home-or-hosted) keeps them.
Warnings and errors that say the same are one [fault](faults.md).

## A line

- A line tells when it was written, how grave it is, which **source** wrote it, and its own words.
- `debug`, `info`, `warn` and `error` are its **level**, each graver than the one before.
- It may have several rows, such as a message with the stack under it.
  Whoever sends it puts together what belongs together, for only there is the file that it was written to.
- It has at most 200 rows and 64 KB; what is over that is cut, and the line says how much (default).
- No line is later than the moment in which it came: one that says so has that moment (default).
- The codes that colour a terminal are taken out.
- Whether a program wrote it to its output or to its errors is not kept, for its level says how grave it is.

### What is read from its words

- **Part**: what stands in brackets at its start, as `[berths]` in `[berths] no room {"ship":"Ada"}`.
- **Fields**: the JSON object at the end of its first row, each a name with its value.
- **Words**: what is left of the first row, with a [blank](faults.md#its-words) for all that changes.
  Of a crash report it is the row that begins with `panic:`.
- **Stack**: rows such as `at moor (src/berths.ts:41:7)`, each a function and a place in the code.
  A place is the makers' own unless it lies in `node_modules` or in the runtime itself.
  Once they named [the folders of their code](#sources), it has to lie in one of these.

### Secrets

- A secret is blanked before anything of a line is kept or counted, and `<redacted>` stands in its place.
- That goes for a bearer token, a JWT, a private key, and a key that begins as those of known services do,
  such as `sk-`, `ghp_`, `xoxb-` and `AKIA`.
- It goes for the value of whatever is called token, secret, password, API key or authorization as well.
- All else is kept as it came, for it never leaves the machine.

## What can be asked

- Lines are found by when they were written, by their sources, by their levels, and by what their fields say.
- A source and a field can be left out as well.
- They are found by any part of their words, from three characters on, whatever the capitals (default).
- All of this can be asked together, of one project or of all of them.
- The answer is a page of the newest lines, in the order in which they were written.
  It says how to ask for the page before it.
- **The lines around one** are the 25 before it and the 25 after it (default).
  They are those of the same source, or of every source.
- None of these questions reads a whole day of lines, so an answer comes at once, however many are kept.

## Counts

- Each line is counted by its minute, its quarter and its hour, its source, its level and its fault, kept or not.
- So how many there were in any time is known without reading a line.

## How long

- A line goes before it is 30 days old, or after as many days as `REFLEX_LINES_DAYS` says, 365 at most.
  A shorter time than before counts within a day.
- A day of lines goes whole, with everything that was written down to find them, so that no word of it is left.
- Its counts go with it, and so does a source of which nothing is left.

## What is not kept

- A source has at most 200,000 lines a day (default).
  The last tenth of them is for warnings and errors alone, so that chatter never hides these.
- What is over that is counted and not kept, and a row at the end of that day says how many lines that were.
- When all lines of a project take more than `REFLEX_LINES_GB`, 50 at first, its oldest day goes (default).
  The page says since when there are lines.

## Sent again

- Whoever sends lines may give each message a number, higher than the one before: its **batch**.
- A batch that came already is taken as well, and nothing of it is counted again.
  So whoever got no answer sends the same once more, and no line is lost or there twice.

## Sources

- A source is a process, or whatever else writes, by its name.
- The makers may say which sources are **lasting**. Every other one is a passing one, such as a run of a test.
- They may name the `folders` in which the code lies on their machine: one for each copy of it, such as a second checkout.
  A place has the same name in each, and opens in the copy that wrote the line, in an editor there:
  `vscode`, `zed` or `webstorm` (default: the first).
- All of this is handed over by `PUT /harbour/sources`, in the place of what was said before.

## Silence

- A source writes its last line when that was written, whenever the line came.
- Of each lasting source is known how long it was silent at most in the last week, and of all sources together too.
  It is told by the quarters in which lines came, so a silence may be told a quarter too long, and never too short.
- A lasting source is **silent** when nothing came from it for longer than that, and for more than 10 minutes (default).
- That is known once a source was silent 20 times in that week, however briefly (default).
  Of one that writes seldom, nobody can say whether its silence is wrong.
- A passing source is never missed, for it is meant to end.
- When all sources together are silent for longer than ever, lines stopped coming, and no source is named.

## Code

- The rows of code around a place come with the line, for the code is on another machine.
  A message brings them once for all of its lines, and each line has those of the places that it names.
- They are as they were when the line was written, five places of a line at most and seven rows of each (default).
- They are those of the makers' own places alone.
- The same rows are kept once a day, and go with that day.
- Secrets are blanked in them as in a line.
