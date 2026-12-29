# Names of events

What the makers of a project call its events, for whoever reads how often they happened.
The three words of an event tell it apart; a name says it to a person.

```json
{
  "names": [
    {
      "events": [["ticket", "buy"]],
      "name": "Tickets sold",
      "means": "Somebody bought a ticket.",
      "more": "good"
    },
    {
      "events": [["ticket", "buy"]],
      "name": "Tickets for a [type]",
      "means": "Somebody bought a ticket for a [type].",
      "more": "good"
    },
    {
      "events": [["ticket", "give back"]],
      "name": "Tickets given back",
      "means": "Somebody gave a ticket back and got their money.",
      "more": "bad"
    }
  ],
  "groups": [
    {
      "name": "Tickets",
      "means": "What people buy at the counter.",
      "holds": ["Tickets sold", "Tickets given back"],
      "total": ["Tickets sold"]
    }
  ]
}
```

## A name

- A name stands for one or more events, which are counted together under it.
- An event of two words that has types stands for all of its types.
- It has one plain sentence, `means`, that says what somebody did or what happened.
- `more` says whether more of it is `good` or `bad`. Without that it is neither.
- With `[type]` in it, a name is one for each type of its events, and the type stands in the place of the blank.
  The same holds for its sentence.
- An event may have several names, such as one for all types and one for a few of them.
- What an event is called by itself is the name that stands for it alone, or else the one with a blank for its type.
  An event with neither is called by its own words.

## A group

- A group holds names that answer one question, in the order in which the makers wrote them.
- `total` says which of them its number counts, where the others are parts of those or something else.
  Without that it counts all of them, and each event once.
- A name may be in several groups, or in none.
- A project that hands over no groups has its categories in their place.

## How it reaches Reflex

- Its makers hand it over: `PUT`, at `/mona/harbour/names`, with at most 1 MB (default).
- `reflex names mona/harbour src/names.ts` does so.
  It reads JSON, or a module that exports `names` and, if there are any, `groups`.
- The vocabulary goes first, for Reflex refuses a name for an event that it does not know, and says which.
- It also refuses two names or two groups that are called the same, a group that holds a name which is not there,
  and a total that is not among what its group holds.
- The answer says how many events have no name yet, so that a new one is not forgotten.
- New names take the place of all old ones. They change nothing that was counted.
- A word may leave the vocabulary later. Its name stays, for what was counted under it stays as well.
- They are apart from the vocabulary, for a page or a tool that tells Reflex something needs none of them.
