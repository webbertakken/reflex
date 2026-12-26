# A site

How the pages of a site tell Reflex something, without ever talking to it.

## The small address

- It is one address on the site's own host, `/reflex` (default), which the site's own server answers.
- The site calls one function there, with a request and the IP address that it came from, and answers with what it gives.
  `packages/site` holds it: `SmallAddress`.
- The function reads and writes the standard `Request` and `Response`, so it runs on any server that knows those.
- The IP address is for counting how much one sender sends, and goes nowhere else.
  The site says where it is found, for a header that one server writes itself, anybody can make up at another.

| Request | Does                                                                     |
| ------- | ------------------------------------------------------------------------ |
| `POST`  | passes on what a page tells                                              |
| `GET`   | says whether this browser is counted: `on` or `off`                      |
| `PUT`   | is [the switch](sending.md#the-switch): `on` or `off`, as the whole text |

## What a page tells it

- The fields of a [message](messages.md#what-a-message-holds) that a browser has: `version`, `by`, `runs`, `events` and
  `errors`.
- `visitor` as well, on the first message of a visit, but only as `true`: the page knows none of the three dates.
- The small address adds the `place`, and puts the day and the words where `true` stood.
- Any other field is refused there, so no page can speak for a server.
- Only a person is a visitor: for anybody else no words are passed on, and no cookie is set.

## What it does with it

- It refuses a page of another site, more than 64 KB, and more than Reflex takes from one address.
- The dates in the cookie move once Reflex has taken their words, and not before (default).
  So a visitor who came while Reflex was away is counted at the next visit that day.
- For a browser that is switched off it passes nothing on, and answers as if it had.
- The same goes for a robot that says in its name that it is one, for it is new at every visit (default).
- It never throws, for that may stop the server of the site: then the answer is 500.
- It waits five seconds for Reflex, and tells it nothing twice (default).

| Answer | When                                                                                |
| ------ | ----------------------------------------------------------------------------------- |
| 204    | it was taken, or there was nothing to pass on                                       |
| 400    | a word is not in the vocabulary, or a field is wrong; it says which, as Reflex does |
| 403    | a page of another site asks                                                         |
| 413    | it is too long                                                                      |
| 429    | too much came from one address, with the seconds until it takes more                |
| 502    | Reflex did not take it, or did not answer                                           |

- Each but the 204 is written in the site's own log, with the reason and with no word of a visitor.
  What happens often takes ever fewer lines.
