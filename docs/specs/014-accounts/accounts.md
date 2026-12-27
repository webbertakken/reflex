# Accounts

One hosted Reflex serves many makers, and each of them sees only what is theirs.

## One Reflex for everybody

- There is one Reflex that its makers run for everybody, the **canonical** one.
  Whoever joins needs no installation of their own.
- Somebody can still run a Reflex themselves, for it is the same Worker:
  [one Worker everywhere](../../adr/0006-one-worker-everywhere.md).
- Its address can change once more, when it has a domain of its own.
  The address before that goes on taking messages for good, for a tool that is out there never learns a new one.

## What an account is

- An **account** holds products, and what goes for all of them: its people, its keys and who listens.
- A product belongs to one account.
- What feeds a product are its [places](../010-places/places.md): a tool, a site, a server.
  They come by themselves with the first message of each, and nobody sets them up (default).
- An account has a name of its own: 1 to 40 small letters, digits and dashes, and it begins with a letter (default).
  It is proposed from the name at GitHub, and nobody else here has it.
- Two accounts can each have a product of the same name.

## Who is in it

- A person signs in [with GitHub](../013-signing-in/signing-in.md), and can be in several accounts.
- Everybody in an account may do the same there (default).
- Whoever is in it lets others in, by their name at GitHub, and takes them out again.
  Reflex keeps their number, for a name can go to somebody else.
- The last one cannot be taken out (default).

## Where it is

- A hosted Reflex names the account before the product: `/mona/harbour/51` (default).
  At home there is no account, and it stays `/harbour/51`.
- The first page of somebody shows the products of all their accounts, those that need them first.
- Whoever may not see an account reads that there is nothing at its address.
  So nobody learns which accounts and products there are.
- A message is the exception: whoever sends one knows the address already.

## Its keys

- An account has a key of its makers, for its agents and its releases, and a key for its sites.
  Each opens that account alone.
- A key is made on the page of the account and shown once; Reflex keeps its digest.
- A new one takes the place of the old one, which works for one more day, so that nothing stands still (default).
- Nobody has a key to every account, not even whoever runs this Reflex.

## Who listens

- Each account names the address that hears of [its new tasks](../008-tasks/tasks.md#whoever-listens).
  The secret that signs them is made with it and shown once.

## What it may cost

- The canonical Reflex is free, so what one account may use has a limit that a normal product never meets:

| What                   | At most (default) |
| ---------------------- | ----------------- |
| products in an account | 20                |
| messages of a product  | 1,000,000 a month |
| source maps            | of 20 versions    |

- Whoever comes near a limit reads so on the first page, days before it is met.
- Past it a message is refused and counted as refused, and nothing that is there goes away.
- Whoever runs this Reflex can raise it for one account.

## Apart from each other

- Every product keeps its [database of its own](../003-system-architecture/architecture.md#the-data), and every
  account has an object that knows its people, keys and products.
- The door asks that object first, so nothing of a product is read for somebody who may not see its account.
- The log of Reflex names the account, and never who sent a message.

## When it ends

- Whoever is in an account can end a product or the whole account.
  Everything of it is gone after 30 days, and until then they can take that back (default).
- They can take all that is kept with them, as JSON (default).
