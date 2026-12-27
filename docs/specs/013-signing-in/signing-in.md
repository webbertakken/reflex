# Signing in

How a person gets in to a hosted Reflex, and what they may do there.
At home nobody signs in, for that Reflex answers its own machine alone.

## Who gets in

- A person signs in with GitHub.
  GitHub says who they are, and Reflex lets in the accounts that whoever runs it names.
- `REFLEX_PEOPLE` names them by their number at GitHub, with a space between them.
  A number stays with its account for good; a name can be given up, and then somebody else can take it.
- Nobody is let in before they are named.
  Whoever is not named reads their own number, so that they can pass it on to whoever runs this Reflex.
- `gh api users/mona --jq .id` tells the number of a name as well.
- What is no number is left out and written down, and the others count.
- A program shows [the key](../003-system-architecture/architecture.md#what-it-is-told-when-it-starts) instead,
  and an agent has no other way in.
- A person who is signed in may do what the key allows (default).

## How it goes

1. Somebody opens a page of Reflex, and it has one button: "Sign in with GitHub".
2. GitHub asks them once whether Reflex may know who they are, and after that no more.
3. They are back at the page that they opened first.

- Without `REFLEX_GITHUB_ID` and `REFLEX_GITHUB_SECRET` there is no such button, and only the key opens anything.
- A program that shows no key hears that it takes one, and no page.
- An attempt lasts ten minutes, and ends in the browser in which it began.
  A random word that GitHub gives back proves the second (`state`), and a secret that GitHub never sees before the
  end proves that nobody else uses its answer (PKCE).
- Whoever is refused, or says no at GitHub, reads why, and can begin again.
- An address to go back to counts only within this Reflex.

## What GitHub is asked

- One thing: the number and the name of the account.
  Reflex asks for no permission, so it can read or write nothing else there.
- What GitHub gives for that is used once and kept nowhere.
- It is asked by a GitHub App of whoever runs this Reflex, with `https://<its host>/_/signed-in` as its callback.
  To let in somebody else than its owner that app has to be public, which lets nobody in by itself.

## A session

- A browser that is signed in has one session: 32 random bytes in a cookie that no script can read.
- Reflex keeps the digest of those bytes, with the account and the end.
  So nobody who reads what it keeps can sign in with that.
- It ends after 30 days, however often somebody comes (default).
- A page that stands open when its session ends says so in its bar, and leads to signing in again.
- The foot of every page names the account and leads to signing out: in this browser, or everywhere.
- Whoever is taken off `REFLEX_PEOPLE` is out at the next thing that they ask, for every request is held against it.

## What changes something

- A browser sends the cookie along by itself.
  So what a person decides is taken only from a page of this Reflex: the request has to name that origin.
  One that names none counts as sent without a session.
- A program with the key names no origin, and needs none.
- The log of Reflex says by which account something was decided, in its number (default).
  A page does not say so yet, for that matters once more than one person decides.

## Made by itself

Reflex has [no library for this](../../adr/0012-reflex-signs-people-in-itself.md).
