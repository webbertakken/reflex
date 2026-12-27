# Accounts

One hosted Reflex serves many makers, and each of them sees only what is theirs.
At home there are no accounts, and nothing on this page counts there.

## One Reflex for everybody

- There is one Reflex that its makers run for everybody, the **canonical** one.
  Whoever joins needs no installation of their own.
- Somebody can still run a Reflex themselves, for it is the same Worker:
  [one Worker everywhere](../../adr/0006-one-worker-everywhere.md).
- Its address can change once more, when it has a domain of its own.
  The address before that goes on taking messages for good, for a tool that is out there never learns a new one.

## What an account is

- An **account** holds projects, and what goes for all of them: its people, its keys and who listens.
- A project belongs to one account.
- What feeds a project are its [places](../010-places/places.md): a tool, a site, a server.
  They come by themselves with the first message of each, and nobody sets them up (default).
- An account has a name of its own: 1 to 40 small letters, digits and dashes, and it begins with a letter or a digit
  (default).
  It is proposed from the name at GitHub, and nobody else here has it.
- No account is called `queue`, for that address is taken.
- Two accounts can each have a project of the same name.

## Who may open one

- Whoever runs this Reflex names the people who may open an account, in `REFLEX_PEOPLE`, by their number at GitHub.
  Each of them is asked for its name after signing in, and nobody else gets further than a page that says so.
- One setting, `REFLEX_OPEN`, lets everybody open one who signs in.
- Whoever is let in to somebody's account need not be named: that opens that account to them, and gives them none of
  their own.
- A person opens one account by themselves, and another one only once they left that (default).
- They do so on the first page that they see: a name, and one button.

## Who is in it

- A person signs in [with GitHub](../013-signing-in/signing-in.md), and can be in several accounts.
- Everybody in an account may do the same there (default).
- Whoever is in it lets others in, by their name at GitHub, and takes them out again.
- Somebody who is let in is in from their next sign-in with that name on.
  From then on Reflex goes by their number, for a name can go to somebody else.
- That waits for 14 days, and lapses after that (default).
  So a name with a mistake in it opens nothing for good, and the page links to it at GitHub to look.
- Whoever is taken out is out at the next thing that they ask.
- The last one cannot be taken out (default).
- An account has at most 50 people, with those who are still to come (default).

## Where it is

- A hosted Reflex names the account before the project: `/mona/harbour/51` (default).
  At home there is no account, and it stays `/harbour/51`.
- `/mona` is the [page of the account](#its-page).
- The first page of somebody shows the projects of all their accounts together.
- A page calls a project by its own name, and by both names where its reader is in more than one account.
  A text always has both, for an agent has to say both.
- Whoever may not see an account reads that there is nothing at its address, the same as where nothing is.
  So nobody learns which accounts and projects there are.
- A message is the exception: whoever sends one knows the address already.

## Its projects

- A project is there once its makers handed over its [vocabulary](../009-sending/messages.md#the-vocabulary), with the
  key of their account.
  Nobody has to make one first.

## Its keys

- An account has a key of its **makers**, for its agents and its releases, and a key of its **sites**.
  Each opens that account alone.
- The key of its makers does all that an agent does.
  It lets nobody in and makes no key, for only a person does that.
- The key of its sites takes away [how much is taken](../009-sending/messages.md#how-much-is-taken), and opens nothing.
- A key is made on the page of the account and shown once.
  Reflex keeps its digest, so nobody who reads what it keeps can show it.
- A new one takes the place of the old one, which works for one more day, so that nothing stands still (default).
  One that got into other hands is ended at once, by a button of its own.
- The page says since when each key is there, and never what it is.
- At most ten of a kind work at once (default).
- Nobody has a key to every account, not even whoever runs this Reflex.

## Who listens

- Each account names one address that hears of [its new tasks](../008-tasks/tasks.md#whoever-listens).
  It begins with `https`, and holds no password.
- The secret that signs them is made with it and shown once.
  Naming another address makes another secret.
- Reflex keeps that secret as it is, for it signs with it.

## Its page

`/mona` is for who sets something up, so nobody has to come here to follow the work.

1. **Its projects**, each with when it told something last and how many messages came in this month.
   Beside it is all that is kept of it, as JSON.
   Below them stands how much the account may use.
   An agent sets up a new one: the page has the words to hand it, with the address and without a key.
2. **Its keys**, and making a new one.
   Without any project they come first, and the key for agents is the one thing that needs this person.
3. **Who is in it**, and letting somebody in or out.
4. **Who listens**.
5. **Ending** a project, or all of it, and taking that back.

- It stands in the place of the first page until there is a project.
- An agent reads it as a text with the key of the makers, and changes nothing there.
- Each part says what is so, with what can be done about it beside that.
- What was refused is said in the part in which it was pressed.
- A secret stands in a frame of its own, with a button that copies it.
  Leaving or loading the page again is the end of it.
- Every form works without a script.

## What whoever runs this Reflex does

- `REFLEX_KEY` is the key of whoever runs this Reflex.
  It opens an account and sets how much one may use, and reads nothing of any.
- `PUT /mona` with that key opens the account `mona`, and answers with its two keys.
  The body names `people` by their number and name at GitHub, or nobody.
- The same with `most` says how many projects it may have, and how many messages a month.
- So a Reflex without an app at GitHub works as well: its keys come from there, and nobody signs in.

## What it may cost

- The canonical Reflex is free, so what one account may use has a limit that a normal project never meets:

| What                   | At most (default) |
| ---------------------- | ----------------- |
| projects in an account | 20                |
| messages of a project  | 1,000,000 a month |
| source maps            | of 20 versions    |

- The first thousand messages of a month are counted one by one.
  Of more than that chance picks one in ten, and then one in a hundred, which stands for all of them.
  So a million is right to about one in a hundred, and counting costs next to nothing.
- Whoever comes to four fifths of the messages reads so on the first page, days before the limit is met.
- Past it a message is refused with 429 and counted as refused, and nothing that is there goes away.
- The maps of a 21st version take the place of the oldest ones.
- Whoever runs this Reflex can raise the first two for one account.

## Apart from each other

- Every project keeps its [database of its own](../003-system-architecture/architecture.md#the-data).
  That goes by a random name that no address has, and only the list of the accounts tells which it is.
- The door asks that list first who somebody is and what they may see:
  [one list says who may see what](../../adr/0013-one-list-says-who-may-see-what.md).
  After that it can reach nothing else, so no page has to remember to ask.
- The log of Reflex names the account and the project, and never who sent a message.

## When it ends

- Whoever is in an account can end a project or the whole account.
  They type its name first, for that is the one thing here that nobody can undo later: `mona/harbour`, or `mona`.
- It takes no message from then on, and is on no page but that of its account.
  A message that comes within the next minute can still be taken, for Reflex remembers that long where one goes.
- Everything of it is gone after 30 days, and until then they can take that back (default).
  Its name stays taken until then, and it counts among the projects that an account may have.
- An account that was ended has a page that offers to take it back, and nothing else.
  Its keys open nothing, and whoever opened it can open no other one before it is gone.
- What cannot be emptied after those 30 days is tried again an hour later, and that is written down.
- Whoever is in an account can take along all that is kept of a project, at `/mona/harbour/kept.json` (default).
  That has the tables of its database as they are, by their names, with a row on each line.
  Bytes are in base64, and the source maps are left out, for those came from the makers.
