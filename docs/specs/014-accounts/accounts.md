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
- An account can get another name.
  Reflex says the new one from then on, in every address, link and task.
  The former one goes on opening the account for good, for a tool that is out there never learns a new one.
  So nobody else gets that name, and the account itself can take it back.
  A tool that counts repositories keeps the former address, for its [shared numbers](../006-counting/counting.md) are
  made from it, and with another one every repository would look new.
- No account is called `queue`, for that address is taken.
- Two accounts can each have a project of the same name.

## Who may open one

- Whoever runs this Reflex names the people who may open an account, in `REFLEX_PEOPLE`, by their number at GitHub.
  Each of them is asked for its name after signing in, and nobody else gets further than a page that says so.
- One setting, `REFLEX_OPEN`, lets everybody open one who signs in.
- Whoever is let in to somebody's account need not be named: that opens that account to them, and gives them none of
  their own.
- A person opens one account by themselves, and another one only once they left that (default).
  They open three within 30 days at most, or leaving each would be a way round every limit (default).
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
  So is what they began to send before that: who they are is asked again once all of it is here.
- A key that they saw still opens the account, for releases need it when somebody leaves.
  The page says so once somebody is out, beside the buttons that make a new one and end the older one.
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
  One that leaked opens nothing from the moment on in which it is replaced, and so do all before it.
- The page says since when each key is there, and never what it is.
- Reflex keeps for each key by which projects it was used and when, to within an hour, and forgets that with the key.
  A use of the list of all tasks counts by itself.
  An old key that is used after there is a new one is written down at once.
- At most ten of a kind work at once (default).
- A form that a browser sends twice makes one key.
- Nobody has a key to every account, not even whoever runs this Reflex.

## Who listens

- Each account names one address that hears of [its new tasks](../008-tasks/tasks.md#whoever-listens).
  It begins with `https`, and holds no password.
- The secret that signs them is made with it and shown once.
  Naming another address makes another secret.
- Reflex keeps that secret as it is, for it signs with it.

## Its page

`/mona` is for who sets something up, so nobody has to come here to follow the work.

1. **The first sentence** says whether anything runs out: "All six projects of mona have messages left.".
   Under it stand the fullest project with its share, and that Reflex costs nothing.
   After a day it says what the fastest one uses in a whole month, by its days in this month, and since when that is.
   From the third day of a month on it foresees which project is full before the month ends, and when.
2. **The messages of this month**: each project with a bar of what it told of what it may, the fullest first.
   Above them stand how many one may send, that the first page warns from four fifths on, and that the rest is refused
   until the next month begins.
   Beside each is all that is kept of it, as JSON.
   Below them stand how many projects there may be, and what the account was called before.
   One more begins by the same steps as [the first one](#the-first-minute).
3. **Who and what gets in**: people, with letting somebody in or out, and the two keys.
   A key says what it lets somebody do, where it goes, when it was used last, and by which projects.
   There are two ways to replace it, for one that leaked and for one that is lost or old.
   Each says what stops and until when, before the button that does it.
   While the old one still opens, the page says which projects have no new one yet.
4. **What starts an agent**: the address that hears of new tasks, with the words to hand an agent that
   [sets up agents](../../instructions/set-up-agents.md).
5. **Deleting** a project, or all of it, and restoring that.

- It stands in the place of the first page until there is a project.
- Until a first message came it opens with [the way there](#the-first-minute), and tells of no messages.
- An agent reads it as a text with the key of the makers, and changes nothing there.
- Each part says what is so, with what can be done about it beside that.
- What was refused is said in the part in which it was pressed.
- A secret stands in a frame of its own, with a button that copies it.
  Leaving or loading the page again is the end of it.
- Every form works without a script.

## The first minute

From a new account to the first message there are three steps, and one of them is to be done now.
A fourth one leads on from there:

1. **Make a key**: a button, and then the key itself, which stands there once.
   A phone has the address of the account to copy before that, for the key belongs on the computer of the agent.
2. **Paste some words to an agent**, in the repository of the project.
   They hold the address and no key, for what is pasted stays in a transcript.
   So the agent says where the key goes, and the person puts it there.
   It sets up what needs no choice, and asks what else to count.
3. **Use the project once**: the version that has Reflex in it sends its first message.
   The page says since when it waits, and has words for the agent where nothing comes.
4. **Let agents do the repairs**, once for all projects, with the words that set them up.
   Nobody needs it to begin, so it has a plus for a number.
   It is done once an address hears of new tasks, or an agent asked for them.
   Until then each repair waits for a person, and the page says so.

- The first sentence says what is to be done now. A step that is done has a green disc, and what comes later is quiet.
- The page goes on by itself: it takes the headline and the steps from the server once another one is to be done.
  It asks every four seconds at first, and less often the longer nothing comes (default).
  While nobody sees the page it does not ask at all.
- A step that shows a key is never taken anew, for no page has that key twice.
- Who gets in, the other key and deleting are folded away until the first message came.
- Once the first message came it says so large, and leads to the project.
  That stands for a day after the project began (default).
- A second project that told nothing yet is no first one, so the page then tells of messages as it always does.
- The page of a project is its last step until the first message came, and then the project itself.
  Everywhere else that project "waits for its first message".
  What a test told is no such message, so then it says "Only a check came yet, on 24 December."
  A project that told something once is silent instead, and what is only measured waits for nothing.
- Where several projects tell something already, none is greeted.
- At home there is no key, so two steps are left, and they stand on the first page.

## What whoever runs this Reflex does

- `REFLEX_KEY` is the key of whoever runs this Reflex.
  It opens an account and sets how much one may use, and reads nothing of any.
- `PUT /mona` with that key opens the account `mona`, and answers with its two keys.
  The body names `people` by their number and name at GitHub, or nobody.
- The same with `most` says how many projects it may have, and how many messages a month.
- The same with `name` gives the account another name (default).
- So a Reflex without an app at GitHub works as well: its keys come from there, and nobody signs in.

## What it may cost

- The canonical Reflex is free, so what one account may use has a limit that a normal project never meets:

| What                   | At most (default) |
| ---------------------- | ----------------- |
| projects in an account | 20                |
| messages of a project  | 1,000,000 a month |
| those without a key    | 50,000 a day      |
| source maps            | 50,000 blocks     |
| their blocks           | 1,000,000 a month |
| a project with them    | 1 GB              |
| requests with a key    | 600 a minute      |
| all of it as JSON      | 3 times a minute  |

- A message counts as one for each ten things that it tells, such as an event, an error or a platform.
  Each of those is written down by itself and paid for, so whoever sends a hundred of them sends ten messages.
- Messages with a key of the account are counted by themselves, and so are those without one.
  Anybody can send the latter, for the address of a project is in each copy of a tool.
  So a flood of them uses up nothing of what a site sends with its key, and no more than its own day.
- The first thousand messages of a month are counted one by one.
  Of more than that chance picks one in ten, and then one in a hundred, which stands for all of them.
  So a million is right to about one in a hundred, and counting costs next to nothing.
- Whoever comes to four fifths of the messages reads so on the first page, days before the limit is met.
- Past it a message is refused with 429 and counted as refused, and nothing that is there goes away.
- A source map is cut into blocks of 2,000 places, and most are one or two.
  When there are too many, the versions that were handed over first lose theirs.
- A source map that finds no room is refused, and that is said to whoever hands it over.
- What a key or a session asks is counted by each isolate, for all of them ask one list of accounts.
  Messages are not among it, but for those of which the isolate does not know yet where they go.
- Whoever runs this Reflex can raise the first two for one account, and the days and the blocks go up with the messages.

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
  A project counts among those that the account may have until then.
- The name of an account that is gone stays taken for good, and nothing else of it.
  What is out there goes on sending to it, so whoever had that name next would hear from the users of somebody else.
  Only whoever runs this Reflex can give it to somebody again.
- An account that was ended has a page that offers to take it back, and nothing else.
  Its keys open nothing, and whoever opened it can open no other one before it is gone.
- What cannot be emptied after those 30 days is tried again an hour later, and that is written down.
- Whoever is in an account can take along all that is kept of a project, at `/mona/harbour/kept.json` (default).
  That has the tables of its database as they are, by their names, with a row on each line.
  Bytes are in base64, and the source maps are left out, for those came from the makers.
