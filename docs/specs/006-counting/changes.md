# What changed

Which events happen more or less often than before, beyond their usual swing.
It is worked out from [what each day brought](../003-system-architecture/architecture.md#what-is-kept), and nobody
has to look for it.

## What is compared

- A day, 7 days or 30 days are held against as many days just before them.
  Both end at the same hour, for a day that runs is never held against a whole one.
- An event that happened fewer than 10 times in both together is left out (default).
- One that began within the two is **new**.
  It has nothing to be held against, so it is told apart from what changed.
- Persons, pipelines and agents can be compared apart, or all together.

## When it is a change

- Every event has a usual swing: the middle one of its last eight steps from one span to the next, as far as they go.
  The middle one and not the average, or a fault that was mended would hide its own repair.
- With fewer than five such steps nobody knows its swing well, so it is taken to be 1.6 times at least (default).
- It is never less than what chance alone does with so few or so many.
- Of all changes that are named, about one in twenty may be chance (default).
  The more events are compared, the further one has to swing: among 1,000 events chance alone moves some 50 far.
- What the whole project grew is not taken off.
  Whoever reads that something came 14 times and now 17 would not understand why that is less.

## Why these numbers

- They were tried on 30 days of two real projects, one with 251 events and one with 330.
- Without the rule about new events a busy week named 86 of 148, most of which a version had just brought.
- With all of them it named 11 of 57 and 3 of 62 for a week, and at most 6 of some 60 for a day.
