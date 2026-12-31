# What changed

Which events happen more or less often than before, beyond their usual swing.
It is worked out from [what each day brought](../003-system-architecture/architecture.md#what-is-kept), and nobody
has to look for it.

## What is compared

- 24 hours, 7 days or 30 days are held against as much time just before them.
  Both end at the same hour, for a day that runs is never held against a whole one.
- Of 24 hours the last one is running, so it holds as much as it brought yet.
  When a change began is worked out without it, for by itself it would look like a fall.
- Of a project that is younger than 48 hours only those hours are compared that have the same ones of the day before.
  With fewer than six of these nothing is (default).
- A year is held against nothing: what changed is told of fewer days (default).
- An event is held only against hours in which it could be told.
  That is from the moment on at which the [vocabulary](../009-sending/messages.md#the-vocabulary) had it,
  so one that comes seldom came not once the day before with truth.
  Where nobody wrote that down, it is from the hour of its first message on.
  What a version began to tell this night did not come "none" yesterday, for nobody knows whether it did.
  With fewer than six such hours beside those of the day before, its page says since when it is told, and no change.
  Nothing opens a page because it is new.
- A sum, such as the number of a group or the one that a project is there for, is held against the time before
  where at least nine in ten of it (default) could be told then.
- Once the types of an action are other ones, or it has some for the first time, that is told in another way.
  From the moment on at which the old ones left the vocabulary its kinds are held against nothing before that,
  and all of them together are, for they were told all along. The types of a page of a site are what they say.
  A sum of which nothing comes since then says nothing of the day before, for its parts have other words by now.
- The ranges of a timing are told by one thing.
  So they are known from the first message of any of them on, and one that was never reached came "none" with truth.
  How long something took stands beside the day before only once all hours of that are known.
- Errors are told from the first message of a project on, whether any came or not.
- Where only some hours of the time before are known, a number is held against those, and says since when.
  What is not known is never told or drawn as none.
- All of this has one place in the code, `Stretch`, and `HeldAgainst` says it.
  Whatever holds a time against the one before it goes through both.
- An event that happened fewer than 10 times in both together is left out (default).
- One that began within the two is **new**, and in a project younger than three days one that did not come before.
  It has nothing to be held against, so it is told apart from what changed.
- Hours are compared only as far back as it is known at which hour everything came.
  A day that was counted before its hours were kept would look as if hardly anything came on it.
- Who came to a site was kept by the hour from the first visit on, so that is compared as soon as the project is old enough.
- Visitors of several days are counted once on each, for from one day to the next nobody knows who somebody was.
- Days are not compared before the project was counted on every day of both.
  Otherwise a whole month would be held against the one day that it began on.
- Persons, pipelines and agents can be compared apart, or all together.

## When it is a change

- Every event has a usual swing: the middle one of its last eight steps from one span to the next, as far as they go.
  The middle one and not the average, or a fault that was mended would hide its own repair.
- Those steps end before the time that is compared, for a change held against itself never stands out.
  The last 24 hours reach into yesterday, so for them the newest step goes to the day before that.
- With fewer than five such steps nobody knows its swing, so it is taken to be what the others in the project swing:
  the middle one of how far those went from the one time to the other, and 1.3 times at least (default).
  With fewer than five others it is 1.6 times (default).
- It is never less than what chance alone does with so few or so many.
- Chance goes by who did it, and not by how often: a game that one visitor began ninety times is one visitor.
  At most as many did it as came to the site in the hours in which it came, or on the days.
  Of what agents do, and where nobody counts who came, each time stands for itself.
- Of all changes that are named, about one in twenty may be chance (default).
  The more events are compared, the further one has to swing: among 1,000 events chance alone moves some 50 far.
- What the whole project grew is not taken off.
  Whoever reads that something came 14 times and now 17 would not understand why that is less.

## When it began

- A change began on the day that splits both spans best into a time before and a time after.
  Only a day after which it happened more often is asked for what grew, and the other way round.
- The day that runs is weighed by how much of a day had come by this hour before.
- Of 24 hours it is the hour from which on they went furthest from the same ones of the day before.
  So the rhythm of a day is no change.
- What came out on that day, or from noon of the day before, is named beside it.
  Of an hour it is what came out in that one or in the one before.
  It came out when the change began, and nobody says that it is why.
- With more than one version in that time each may be it, so their number is said in the place of a name.

## Why these numbers

- They were tried on 30 days of two real projects, one with 251 events and one with 330.
- Without the rule about new events a busy week named 86 of 148, most of which a version had just brought.
- With all of them it named 11 of 57 and 3 of 62 for a week, and at most 6 of some 60 for a day.
