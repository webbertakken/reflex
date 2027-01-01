# Signing in

How a person gets in to a hosted Reflex, and what they may do there.
At home nobody signs in, for that Reflex answers its own machine alone.

## Who gets in

- A person signs in with GitHub, which says who they are.
- Reflex lets them in when they are in an [account](../014-accounts/accounts.md), when somebody in one let them in by
  their name, or when they may open one.
- `REFLEX_PEOPLE` names who may open an account, by their number at GitHub, with a space between them.
  A number stays with somebody for good; a name can be given up, and then somebody else can take it.
- `REFLEX_OPEN` is `yes` where everybody may.
- Whoever may do none of this gets a sentence to copy.
  For the people of the account in the address it says which name to let in, and where.
  For whoever runs this Reflex it says the number, where the address names no account.
  Beside it they can try again once they were let in, or sign in as somebody else.
- `gh api users/mona --jq .id` tells the number of a name as well.
- What is no number is left out and written down, and the others count.
- A program shows [a key of an account](../014-accounts/accounts.md#its-keys) instead,
  and an agent has no other way in.
- A person who is signed in may do in their accounts what the key of the makers allows, and see to the account itself.

## How it goes

1. Somebody opens a page of Reflex, and it has one button: "Sign in with GitHub".
2. GitHub asks them once whether Reflex may know who they are, and after that no more.
3. They are back at the page that they opened first.
   The page with the button names that address, and never says whether something is there.

- At the address itself, `/`, that page says what Reflex is and that it costs nothing.
  Where everybody may open an account it says that as well.
- At any other address it says that whoever is not let in yet reads next whom to ask.
- Both lead to the repository of Reflex, for whoever comes there may have been told no more than the address.
- Without `REFLEX_GITHUB_ID` and `REFLEX_GITHUB_SECRET` only keys open anything.
  A browser then reads that nobody can sign in yet, and what whoever runs this Reflex has to do.
- A program that shows no key hears that it takes one, and no page.
- An attempt lasts ten minutes, and ends in the browser in which it began.
  A random word that GitHub gives back proves the second (`state`), and a secret that GitHub never sees before the
  end proves that nobody else uses its answer (PKCE).
- Whoever is refused, or says no at GitHub, reads why, and can begin again.
  What GitHub calls an error is written down as well.
- Whoever is signed in already goes on at once, unless they ask for another account.
- An address to go back to counts only within this Reflex.
- Whoever is let in nowhere has words to send to whoever sent them the address.
  For a project of their own they have their number for the owner of this Reflex, and the way to run one themselves.

## What GitHub is asked

- One thing: the number and the name of whoever signs in.
  Reflex asks for no permission, so it can read or write nothing else there.
- What GitHub gives for that is used once and kept nowhere.
- It is asked by a GitHub App of whoever runs this Reflex, with `https://<its host>/_/signed-in` as its callback.
  Its id and a secret of it go into `REFLEX_GITHUB_ID` and `REFLEX_GITHUB_SECRET`.
  To let in somebody else than its owner that app has to be public, which lets nobody in by itself.

## A session

- A browser that is signed in has one session: 32 random bytes in a cookie that no script can read.
- Reflex keeps the digest of those bytes, with who it is and the end.
  So nobody who reads what it keeps can sign in with that.
- It ends after 30 days, however often somebody comes (default).
- A page that stands open when its session ends says so in its bar, and leads to signing in again.
- The foot of every page names who is signed in and leads to signing out.
  That goes for this browser with its frames, or for everywhere.
- A session that is none is asked after 60 times a minute at most, and whoever shows it is a stranger.
  That counts for each session by itself: whatever others show at the same address shuts nobody out.
- Every request is held against the accounts anew, so whoever is taken out of one is out at the next thing they ask.
  Taking somebody off `REFLEX_PEOPLE` only keeps them from opening another one.

## In a frame

GitHub shows itself in no frame, and a browser keeps the cookies of a frame apart from those of a page.
So a frame of [other software](../004-interface-design/embedded.md) signs in by a window:

1. The page in the frame has the same button, and that opens a window.
2. The window signs in as any page does, gives the frame a pass, and closes.
3. The frame trades the pass for a session of its own, and shows its page.

- A pass works once and lasts a minute. It opens nothing by itself.
  The window hands it only to a page of this same Reflex, so no other software ever hears it.
- That session counts within that software alone (`Partitioned`), and ends with the one that
  the window has.
- Somebody whom GitHub knows already presses one button and sees no page of GitHub.
- A frame on another host of the same site has the session of the page itself, and needs none of this.
- A browser that keeps no cookie for a frame cannot sign in there, and the frame says so.
  The page itself still can.
- A frame with `sandbox` has to allow windows, scripts and its own origin.

## What changes something

- A browser sends the cookie along by itself.
  So what a person decides is taken only from a page of this Reflex: the request has to name that origin.
  One that names none counts as sent without a session.
- A program with the key names no origin, and needs none.
- The log of Reflex says by whom something was decided, by their number at GitHub, every time (default).
  A page does not say so yet, for that matters once more than one person decides.

## Made by itself

Reflex has [no library for this](../../adr/0012-reflex-signs-people-in-itself.md).
