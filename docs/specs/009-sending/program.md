# A program that runs for long

How a daemon or a tray application in Rust, on somebody's own machine, tells Reflex what goes wrong.

- It comes in by the crate `reflex-telemetry`, which `crates/reflex-telemetry` holds.
- It tells errors and runs. It has no events and no shared number of a repository (default).
- Its place is a `machine`, as that of [a tool](tool.md) is.

## What it tells

| What                         | How                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------- |
| each `tracing::error!`       | its step and its known sentence, and the system that it ran on               |
| each panic                   | the file in which it arose as its step, when that is listed, or else `panic` |
| an error that is handed over | the first of the steps given with it that is listed                          |
| runs                         | one for each hour in which it did something that it was asked for            |

- The step of an event is its module with its `op`, as in `host load`, or the module alone, or the `op` alone.
  The first of these that is listed is told, and `run` when none is.
- A sentence is looked for in all that an event says, on the machine itself. No other word of it goes further.
- What a program logs while it panics is that panic, and is not told again.

## A run is an hour

- A tool ends, and is started anew. A daemon goes on for weeks, so its hours take the place of runs.
- The makers call `ran` when a job is done, well or badly. An hour with such a call is one run, however many there were.
- An hour in which it did nothing is no run, so waiting proves no repair.
- The same error in the same step is told once an hour, so a flood is a single thing.

## Who is asked

The first of these that fits decides:

| When                                      | It is told  |
| ----------------------------------------- | ----------- |
| `REFLEX_TELEMETRY=0`, or `DO_NOT_TRACK=1` | no          |
| `REFLEX_TELEMETRY=1`, or `print`          | yes         |
| `cargo` or a test started it              | no          |
| it runs in a pipeline                     | yes         |
| its owner answered                        | as they did |
| anything else                             | no          |

- That nobody watches a daemon changes nothing: it runs on somebody's own machine, and
  [people are asked](../../adr/0002-pipelines-send-people-are-asked.md).
- The program asks in its own window, once, and keeps the answer in its own settings.
- Or it tells its owner there that it sends, with the switch beside it, and hands over a yes until they turn it off.
  Then it also says so where no window is seen: as it is installed, and in its log.
  Settings that cannot be read count as a no.
- `turn` tells the answer to a process that runs. It overrules nothing that the environment says.
- What happened before the answer is not kept, and never told.

## How it is sent

- An error goes within a second, and a run within a minute, each with all that waits (default).
- A thread of its own sends it, by a function that the program gives: it has an HTTP client already.
- It never panics, and holds nothing up. When 256 things wait for that thread, more are lost (default).
- `end` sends what waits before the program ends. A panic waits for that, for two seconds at most (default).
- When Reflex does not take a message it is lost, and the program's own log says so, in ever fewer lines.

## The same in both languages

- `crates/reflex-telemetry/tests` holds sentences and a message that the tests of both languages read.
