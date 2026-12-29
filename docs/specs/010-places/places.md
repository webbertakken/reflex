# Places

What is the same for every project, and what depends on where it runs.
A project that runs in several places follows the rules of each: a web app has a browser, a server and perhaps a tool.

## The same everywhere

- **Events** are three words from the project's vocabulary: a category, an action and a type.
  Reflex refuses an event that is not in it, word for word.
  An action that says it all has no types; then the event is two words (default).
  What its makers [call it](../006-counting/names.md) is for whoever reads, and is never told with it.
- **Errors** carry known words only, and become problems and tasks: [problems](../007-problems/problems.md).
- Every [message](../009-sending/messages.md) names the place, and the version of the project there.
- It tells whether a person, a pipeline, an agent or a test caused it, so that people can be counted apart (default).
  Only a person is a visitor, and what a test does counts for no repository (default).
- An IP address is dropped before anything is written.
- One switch turns everything off, and sending is never in the way.

## What the place decides

| Place                        | Who is asked                             | How its users are counted                       |
| ---------------------------- | ---------------------------------------- | ----------------------------------------------- |
| Somebody's machine           | a pipeline sends, a person is asked once | by [shared number](../006-counting/counting.md) |
| Somebody's browser           | nobody, for nobody is told apart         | [it counts itself](../006-counting/visitors.md) |
| A server of the makers       | nobody: it is their own                  | not at all (default)                            |
| A machine that holds secrets | nobody: only counts and known words go   | not at all: it is the only one (default)        |

## What an error needs from its place

- In a browser the code is packed, so the makers hand Reflex the source maps of each version (default):
  [spots](../007-problems/spots.md).
  A server that runs from its source names the line itself.
  The names in their own code are known words.
- What a runtime writes around a user's word is known; the user's word in it is blanked.

## What the subject decides

- For some projects the use alone tells something about a person, such as the website of a medical practice.
- Such a project counts its visits as a whole: no page, and no returning visitor.
- Its errors name the page that broke, and never a visit.
