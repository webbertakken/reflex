# Counting

Reflex counts the repositories that use a project, for good, without knowing which repositories they are.
The visitors of a site are counted in another way: [visitors](visitors.md).
The measurements behind this page are in [the research](../../research/anonymity.md).

## The shared number

- A repository is counted by its **shared number**, from 1 to 16,384.
- Its own machine works the number out, from the name of the project and the address of the repository.
- Only the number leaves the machine; the address never does.
- It never changes, so a repository counts as the same one for as long as it uses the project.
- Thousands of repositories have the same number: about 24,000 of the public ones on GitHub.
- One repository has unrelated numbers in two projects, so that their counts cannot be laid side by side (default).
- How it is worked out is fixed for good, because any change would make every repository look new.
  `packages/counting/src/shared-number.test.ts` holds numbers that must always come out the same.

## The tally

- A **tally** holds which numbers were seen in one month: one bit for each.
- How full it is tells how many repositories there were.
- Each way in has a tally of its own, and one more holds all of them: a repository with two ways in is one repository.
- Folders have numbers and tallies in the same way, beside those of the repositories (default).
- There is no tally of a day or a week, because a pattern of days could tell one repository from another (default).
- How often a project runs is a plain count beside the tally, without any number in it.

## A small crowd

- A number hides a repository only among many others.
- With 200 repositories on 16,384 places, somebody who gives one a chance of 10 % to be among them could look its
  number up, and be 90 % sure.
- So a tally has no more places than suit its crowd: numbers are folded onto fewer places before anything is kept.
- It has the fewest places at which at most half of them are in use, from 8 to 16,384 (default).
  That chance of 10 % then becomes 28 % at most, from the third repository on.
- The count of one month sets the places of the next.
  The first month takes them from the number of repositories that the core maintainers expect (default).
- Places double and halve evenly, so two months of different sizes are compared at the smaller size.

| Repositories | Places | Count off by | 6 % onboarded, off by | 5 % offboarded, off by |
| ------------ | ------ | ------------ | --------------------- | ---------------------- |
| 200          | 512    | 3.3 %        | 12, by 2              | 10, by 2               |
| 1,000        | 2,048  | 1.6 %        | 60, by 6              | 50, by 6               |
| 5,000        | 8,192  | 0.9 %        | 300, by 16            | 250, by 14             |
| 20,000       | 16,384 | 0.7 %        | 1,200, by 54          | 1,000, by 50           |

## Onboarded and offboarded

- A repository is onboarded in a month when it was not seen in the month before (default).
- It is offboarded in the first month in which it is no longer seen (default).
- Both follow from how full three tallies are: that of the month before, that of this month, and the two together.

## Months in a row

- Two months together tell how many repositories stayed, and three tell how many came three months in a row.
- Both follow from the tallies alone, however many months are compared, and no repository is known again.
- With 1,000 repositories both are off by less than 2 %, with 200 by less than 4 %:
  [the measurements](../../research/returning-visitors.md#three-months-in-a-row-for-repositories).

## By the hour

Before the first of an hour is counted, what its day had brought by then is noted, once for each event.
So an hour is the difference between two notes, and costs a row for each event that differs.

- The last 24 hours are told of each event, whoever did it, but for a test.
- The running hour is the last of them, and is not over.
- The notes of a day are kept as long as it is held against another.

## The address of a message

- Every message reaches Reflex from an IP address.
- That address is dropped before anything is written, and stands in no log.
