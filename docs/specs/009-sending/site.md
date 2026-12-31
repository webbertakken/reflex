# A site

How the pages of a site tell Reflex something, without ever talking to it.

## The small address

- It is one address on the site's own host, `/reflex` (default), which the site's own server answers.
- The site calls one function there, with a request and the IP address that it came from.
  It answers with what that gives.
  [The package](package.md) has it as `SmallAddress`, behind `/site`.
- The function reads and writes the standard `Request` and `Response`, so it runs on any server that knows those.
- The IP address is for counting how much one sender sends, and goes nowhere else.
  The site says where it is found, for a header that one server writes itself, anybody can make up at another.

| Request | Does                                                                     |
| ------- | ------------------------------------------------------------------------ |
| `POST`  | passes on what a page tells                                              |
| `GET`   | says whether this browser is counted: `on` or `off`                      |
| `PUT`   | is [the switch](sending.md#the-switch): `on` or `off`, as the whole text |

## The package

- A site uses two doors of [the package](package.md): `/site` for its server, and `/page` for its pages.
- A word that is not in the vocabulary fails where the site is built, for the package brings its types.

## What needs no words

- A site names its pages, and all of this is told without another word from its makers:

| What                         | How                                                        |
| ---------------------------- | ---------------------------------------------------------- |
| visits                       | one for each tab                                           |
| visitors                     | new, returning or regained, in a day, a week and a month   |
| the parts that a visit saw   | the event `visit part`, with the first folder of each page |
| the pages that a visit saw   | the event `visit page`, with the page as it is listed      |
| errors that nothing caught   | their step, their browser and their line in the code       |
| the sentences of most errors | what browsers, React and packers say, after the site's own |

- `SiteVocabulary.of({ pages })` writes the vocabulary that has all of it, for the page and for Reflex alike.
  The steps of its errors are its parts as well.
  Whatever the makers say themselves takes the place of that answer: `users`, `steps`, `platforms`.
  Finer steps tell better where an error happened, and split one that is on every page.
  Their own `events` and `sentences` come beside it.
- A page may hold a blank, as in `/orders/[order]`, which fits any one word of a path.
  The page is told with its blank, so the word of a visitor stays in the browser.
- A page that is not listed is told as its part alone (default).
- A site that leaves out `pages` has no page and no part counted, and one that says `users: 'visits'` has no visitor.
- A page that is shown without loading another one is told as well, by the path of its address.
  A site that writes its pages elsewhere, such as behind a `#`, gives a function that says which one it is: `at`.
  Where the address of the browser stays the same, it calls `seen` for each page that it shows.

## What a page tells it

- The fields of a [message](messages.md#what-a-message-holds) that a browser has: `version`, `by`, `runs`, `events` and
  `errors`.
- `visitor` as well, on the first message of a visit, but only as `true`: the page knows none of the three dates.
- The small address adds the `place`, and puts the day and the words where `true` stood.
- Any other field is refused there, so no page can speak for a server.
- Only a person is a visitor: for anybody else no words are passed on, and no cookie is set.

## What it does with it

- A site that others show in a frame says `isFramed`, and one behind a proxy the path at which it is `seenAt`:
  the browser goes by that path when it sends a cookie, and the site by its own.
- Where many people share one address, as behind a proxy that hides theirs, it says how many it takes: `mostAMinute`.
- It refuses a page of another site, more than 64 KB, and more than Reflex takes from one address.
- The dates in the cookie move once Reflex has taken their words, and not before (default).
  So a visitor who came while Reflex was away is counted at the next visit that day.
- For a browser that is switched off it passes nothing on, and answers as if it had.
- The same goes for a robot that says in its name that it is one, for it is new at every visit (default).
- An answer to a browser that is switched off sets two cookies, so the site's server passes on each of them.
- It never throws, for that may stop the server of the site: then the answer is 500.
- It waits five seconds for Reflex, and tells it nothing twice (default).
- A site whose server is a Worker of the same zone as Reflex gives it a `fetch` of its own, as
  [a Worker](server.md#a-worker) does.
- What it refuses or loses stands in the log of the site's server, or goes to the function that it gets as `note`.
  So does what Reflex [left out](messages.md#what-is-left-out) of a visit, of which the page hears nothing.

| Answer | When                                                                 |
| ------ | -------------------------------------------------------------------- |
| 204    | it was taken, or there was nothing to pass on                        |
| 400    | a field is wrong; it says which, as Reflex does                      |
| 403    | a page of another site asks                                          |
| 413    | it is too long                                                       |
| 429    | too much came from one address, with the seconds until it takes more |
| 502    | Reflex did not take it, or did not answer                            |

- Each but the 204 is written in the site's own log, with the reason and with no word of a visitor.
  What happens often takes ever fewer lines.

## What runs in the page

- The site's own code calls one function once, `tellReflex`, with its vocabulary and its version.
  It gives back `event`, `error`, `uncaught`, `seen`, and `isOn` and `turn` for the switch.
- The switch waits for no visit that is under way, for the answer to that
  [cannot count the browser again](../006-counting/visitors.md#who-turns-the-dates-into-words).
  It asks how it stands afterwards, and says that it did not turn where the browser keeps no cookie.
- What the small address does not answer within ten seconds is given up, so nothing holds the next question (default).
- Whether a browser is counted is never guessed: when the small address does not say, neither does the page.
- The vocabulary is the same that the makers hand to Reflex, so a word that is not in it fails before the site is built.
  A page that carries no more than the type of its vocabulary, with `string` for each word, may tell any event in two
  words or in three.
- It says whether visitors are counted, or visits alone, so that stands in one place.
- Nothing is told while a browser only prepares a page that nobody has opened yet.
- A page that a program steers, as in a test of the site, tells that a test caused it.
  A site that knows its own people says the same of them by `by`, which is asked as each message is sent.

### A visit

- Where visitors are counted, a visit is a tab.
  The tab remembers what its visit told, and forgets it when it closes; none of it leaves the browser but as events.
- A browser that may not remember tells of a visit, and of no visitor.
- Where visits alone are counted nothing is remembered.
  A visit begins when a page is opened from outside the site, and not when it is loaded again.
- A tab can stay open for weeks, so another day begins another visit, and so does another version of the site.
  It begins with the first thing that happens then, or as somebody comes back to the tab, and tells everything anew.
  Otherwise nobody could see that an error is gone from the version that mended it.
  It is the day in UTC, as [visitors](../006-counting/visitors.md) are counted by it.
- An event is told once in a visit, and so is an error with the same words in the same step.
  An unknown error is told again when it arose elsewhere, up to five in a step, and says where those before it did.
  Where nothing is remembered that goes for each page that loads.

### An error

- It hears of each error that nothing caught, and of each that the site hands to it.
  Many a framework catches one itself, so [the site hands that over](../../instructions/join-a-site.md).
- Its words are looked up in the page itself.
  When it holds no known sentence, no word of it is sent.
- A site with many known sentences gives them by `moreSentences`, so that a visit without an error never loads them.
  They are asked for at the first error, and it waits until they are there.
  When the page is left before that, it is lost.
  When they cannot be loaded, it is looked up among those that the page has.
- Its step is the longest of the vocabulary with which the path begins.
  `/` is always among them, so every path has one, and the path itself is never sent.
- Its page goes beside the step, as it is listed and with its blanks, and not at all when it is not listed.
  It is the first page of the step on which the visit met that error.
- It ran `on` the browser, when that is among the platforms: `chrome`, `edge`, `firefox` or `safari`.
- An error in the script of another host, such as an extension of the browser, is not told (default).
  The host that a site has its packed files on is none of those, once `scripts` says below which address they lie.
  Such a script is loaded with `crossorigin`, or the browser hides what went wrong in it.
  Neither is the one about `ResizeObserver`, which browsers raise when nothing is wrong (default).
- A site that knows errors which are no fault says so by `isFault`, which is asked for each that nothing caught.
  What the site hands over by `error` is always told.
- One that the site dealt with, and said so by `preventDefault`, is not told either.
  The site has to listen before it calls `tellReflex`, for a browser asks in that order.
- A site that listens from its first line on hands over by `uncaught` what nothing caught until then, with its script.
  It is sifted as every later one is.
- A script is known by its path, without what follows a `?`.
  Where many scripts share one path, the site says by `fileOf` under which one each hands over its source map.

### When it is sent

- What is told within a second goes together (default), and at once when the page is left.
  A site on HTTP/1.1 may lose that last one, when the browser still waits for a connection; one on HTTP/2 does not.
- Tabs that open together tell of their visitor one after the other, so the second one has the cookie of the first.
  An answer that never comes holds the others for ten seconds at most.
- It waits for nothing, shows nothing and tells nothing twice.
  When Reflex or the small address is away, the site goes on as it was.
