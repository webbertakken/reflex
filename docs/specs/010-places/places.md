# Places

What is the same for every product, and what depends on where it runs.
A product that runs in several places follows the rules of each: a web app has a browser, a server and perhaps a tool.

## The same everywhere

- **Events** are three words from the product's own list: a category, an action and a type.
  Reflex refuses an event that is not on that list, word for word.
  An action that says it all has no types; then the event is two words (default).
- **Errors** carry known words only, and become problems and tasks: [problems](../007-problems/problems.md).
- Every message names the version of the product.
- Every event tells whether a person, a test or an agent caused it, so that people can be counted apart (default).
- An IP address is dropped before anything is written.
- One switch turns everything off, and sending is never in the way.

## What the place decides

| Place                        | Who is asked                             | How its users are counted                       |
| ---------------------------- | ---------------------------------------- | ----------------------------------------------- |
| Somebody's machine           | a pipeline sends, a person is asked once | by [shared number](../006-counting/counting.md) |
| Somebody's browser           | nobody, for nobody is told apart         | [it counts itself](../006-counting/visitors.md) |
| A server of the makers       | nobody: it is their own                  | not at all (default)                            |
| A machine that holds secrets | nobody: it has a Reflex of its own       | not at all: it is the only one (default)        |

## What an error needs from its place

- In a browser the code is packed, so the makers hand Reflex the source maps of each version (default).
  The names in their own code are known words.
- What a runtime writes around a user's word is known; the user's word in it is blanked.

## What the subject decides

- For some products the use alone tells something about a person, such as the website of a medical practice.
- Such a product counts its visits as a whole: no page, and no returning visitor.
- Its errors name the page that broke, and never a visit.
