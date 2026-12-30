# How many runs without an error prove a repair?

Worked out and simulated on 26 December 2026.

## The question

- A repair came out, and the error stays away.
- It may be gone, or it may be late: an error that comes once in 200 runs stays away for 600 runs once in twenty times.
- How often an error comes is only known from the errors that came, and often there were few.

## The plain rule is wrong when it matters

- The plain rule: once three errors were to be expected and none came, the repair is proven.
- That is wrong once in twenty times when the rate is known, for `e^-3` is 5 %.
- With few errors before it, the rate is a guess, and the rule calls a repair proven that did nothing:

| Errors before | Proven by chance, plain rule | Proven by chance, our rule | Runs it takes, in times those before |
| ------------- | ---------------------------- | -------------------------- | ------------------------------------ |
| 2             | 39.9 %                       | 5.0 %                      | 19                                   |
| 3             | 24.9 %                       | 5.0 %                      | 3.5                                  |
| 4             | 18.6 %                       | 5.0 %                      | 1.7                                  |
| 5             | 15.3 %                       | 4.9 %                      | 1.1                                  |
| 10            | 9.4 %                        | 4.9 %                      | 0.4                                  |
| 30            | 6.3 %                        | 5.0 %                      | 0.11                                 |
| 100           | 5.4 %                        | 5.0 %                      | 0.03                                 |

- Each row was simulated 200,000 times, with repairs that change nothing.

## Our rule

- Count from the first error on: that one starts the clock, and says nothing about how often errors come.
- After it came `k` errors in `n` runs. Had nothing changed, the next one stays away for `m` runs with a chance of
  `(1 + m / n) ^ -k`, however often the error really comes.
- So a repair is proven after `m = n * (20 ^ (1 / k) - 1)` runs without it.
- An error that came once has `k = 0`: no number of runs proves that it is gone.

## What it does not see

- Errors that come in clusters, as when one machine tries again a hundred times, count as if they came apart.
  That is why a run tells the same problem once.
  A server had eleven errors in an hour, five more 14 hours later, and two with a restart 2½ hours after those.
  By the rule alone, 3½ hours without one prove that they stopped, though they had stayed away four times as long.
  So a silence says nothing before it is longer than each one from which the errors came back.
- Who runs the new version first may not be who had the error.
- An error that comes in no run. A server had seven requests and sixteen errors of a job in twelve hours.
  By the runs alone, the first four requests after the repair prove it, and those can come within a minute.
  So [on a server the hours count as well](../specs/007-problems/problems.md#on-a-server-the-hours-count-as-well).
