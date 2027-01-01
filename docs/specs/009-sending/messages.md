# Messages

What a project tells Reflex, what Reflex refuses, and what is left of a message afterwards.

## What a message holds

- A message is one JSON object, posted to the address of its project: `/mona/harbour`, or `/harbour` at home (default).
- The first three fields are always there, and each of the others when it has something to tell.

| Field        | Tells                                                               | Holds                                                                   |
| ------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `place`      | where the project runs                                              | `machine`, `browser` or `server`                                        |
| `version`    | which version of it speaks                                          | a number like 1.0.4, or a commit                                        |
| `by`         | who caused it                                                       | `person`, `pipeline`, `agent` or `test`                                 |
| `runs`       | how many runs began with it                                         | 0 or 1; a server tells how many requests and jobs it did, up to 10,000  |
| `events`     | what happened                                                       | events, each in its two or three words; a server's may have `times`     |
| `errors`     | what went wrong                                                     | for each its `step`, its known `words`, and what it ran `on`            |
| `visitor`    | whether this visitor came before                                    | the `day` it is about, and the words that it `tells`; from a browser    |
| `repository` | which shared number a repository has                                | its `number`, its `way` in, and numbers of `folders`; from a machine    |
| `logs`       | what it wrote about itself, at home only                            | for each line when (`at`), how grave (`level`), `from` what, and `line` |
| `batch`      | which [batch](../011-logs/logs.md#sent-again) of lines this is      | its sender (`of`), and a `number` that only grows                       |
| `code`       | [rows of code](../011-logs/logs.md#code) around places in the lines | `file`, `line`, the number of the `first` row, and `rows`               |

A visit to a site that ran into an error:

```json
{
  "place": "browser",
  "version": "4.8.1",
  "by": "person",
  "runs": 1,
  "events": [["page", "open", "timetable"]],
  "errors": [{ "step": "/timetable", "words": "can't load [file]", "on": { "safari": "26.1" } }],
  "visitor": { "day": "2026-12-26", "tells": ["Day.Returning"] }
}
```

- A `pipeline` is whatever runs without anybody asking at that moment: a build, a routine at its hour, or a restart.
- An error without `words` is unknown.
- What an error ran `on` is a system, a browser or a tool, each with its version, or `null` where that is not known.
- An error of a browser tells on which `page` of the vocabulary it happened, when that is listed.
- An error of a browser or a server tells `at` which [spots](../007-problems/spots.md) in its code it arose.
- A server gathers what is the same and says how many `times` it came, up to 10,000: beside an error,
  and for an event as `{ "event": ["round", "end"], "times": 40 }`.
  It costs as one thing, for it is one.
  Nobody else may say so, for a stranger could then count as thousands.
- An unknown one of a browser tells `earlier` the spots of each that the same visit told in that step before.
- A message of a tool tells a whole run, once it ended; a site tells its visit as it goes (default).

## The vocabulary

- A project's vocabulary is all that it may tell: what is not in it is [left out](#what-is-left-out).
  Its makers hand it to Reflex: `PUT`, at the same address (default).
- It holds the `events`, the `steps`, the `platforms`, the `ways` in with how many repositories are expected in each,
  and the known `sentences`.
- It says as well how the `users` of the project are counted: as `repositories`, as `visitors`, or only as `visits`.
- A new one takes the place of the old one whole.
  A word that left it is taken for 30 days more, for a page that somebody opened before still tells it (default).
  Others run an old version of a tool for longer, so its vocabulary keeps the words of all versions in use.
- An action that had no types and now has some is taken without one for those 30 days as well, and the other way round.
- Reflex keeps since when it has each event, and forgets that with the word.
- It reaches Reflex before the version that speaks it comes out (default).
- It has at most 1 MB (default).
- `reflex vocabulary mona/harbour src/vocabulary.ts` hands it over.
  It reads JSON, or a module that exports `vocabulary`.

## What is left out

- A word that is on no list of the vocabulary never costs the rest of its message, so no visit is lost by it:
  [what no list has is left out](../../adr/0017-what-no-list-has-is-left-out.md).
- Only the least that cannot do without the word goes, and all else of the message counts:

| On no list           | Left out                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| an event             | that event                                                                                             |
| the step of an error | that error, for it would be of no problem                                                              |
| a sentence           | the sentence, so the error counts as an [unknown](../007-problems/problems.md#what-an-error-tells) one |
| the page of an error | the page                                                                                               |
| what an error ran on | that platform                                                                                          |
| the way in           | the repository, for it is counted by its way                                                           |

- The answer is 200 then, and names up to five of them by their place alone (default):
  "Left out: events.0 has to be an event of the vocabulary. All else is taken."
- Whoever sent it writes that in their own log, and so does Reflex in its own.
- Reflex never keeps or shows the word itself, for anybody can send one.
  It counts by the day what was left out, by the words beside it that are on a list.
  So of `page/open/anna` it keeps `page/open`, and that the third word was on no list.
- With that go the version and the place that told the last one, and all of it is gone after 30 days (default).
- [The page of the project](../004-interface-design/parts.md#left-out) tells it for seven days, and so does the first
  page (default).
- What is left out is weighed as a thing of its message, for it is written down as well.

## What is refused

- A message is refused whole when its shape is wrong, for then nobody knows what the rest of it means.
- So is one with a field that is not above, or with something else in a field than what that holds.
- So is one of more than 64 KB, or with more than 100 events, errors or folders (default).
- So is one with log lines, by a Reflex that is hosted.
  At home there may be 1,000 of them in 1 MB, each as long as fits in that, and of the last 29 days (default).
  One at home with keys takes them with a key of the account only, for they are kept as they are written.
- So is a day that is neither today nor yesterday, by Reflex's own clock (default).
- The answer names the field and says what it has to be, such as "runs has to be 0 or 1".
  It never repeats what stood there, and neither does the log of Reflex.
- A browser is refused that posts from another site's page, for a site passes its messages on by itself (default).

## How much is taken

- Anybody can send a hosted Reflex a message, so it takes 60 requests a minute from one address (default).
  That goes for all that comes without a key or a session, also for a wrong one, so nobody can try many.
  Whoever shows a good one is let in, however many wrong ones came from the same address.
- The next one is refused, with status 429 and the seconds until it takes more.
  What it told is lost, for a sender tells nothing twice.
- An address of the newer kind, IPv6, is known by its first half, for somebody has all addresses with that half.
- The addresses are kept in memory alone, and forgotten when the minute is over.
- A site passes its visitors' messages on from few addresses.
  So it shows the [key of its account's sites](../014-accounts/accounts.md#its-keys), which lets it send as many as it
  has, and opens nothing else (default).
  The site itself sees to it that no visitor sends too many.
- A project takes [so many a month](../014-accounts/accounts.md#what-it-may-cost), and the rest gets 429 as well.
  Those that come without a key have a share of each day, so that a flood is over the day after.
- A Reflex at home takes all that comes. One with keys does so of whoever shows one.

## What is left of it

- Reflex adds a message to its counts in one go and forgets it.
  Only a log line stays as it came: [what is kept](../003-system-architecture/architecture.md#what-is-kept).
- Its moment is that of Reflex's own clock, so a wrong clock elsewhere changes nothing.
- The IP address that it came from goes no further than the door: only the message itself is passed on to be counted.
- A sender need not wait for the answer, and tells nothing twice that was answered (default).
