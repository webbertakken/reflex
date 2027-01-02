# Embedded

How other software shows a view of Reflex: in a frame, as it shows a video.

```html
<iframe
  src="https://reflex.example/mona/harbour/51"
  title="harbour 51 at Reflex"
  loading="lazy"
  style="color-scheme: dark"
></iframe>
```

- Every page can stand in a frame, at the address that it has anyway (default).
  The page of a [problem](pages.md#the-page-of-a-problem) is made for it: it says what it asks in one word.
- The other software needs no script, no package and no word with Reflex before it knows the address.

## Who may frame it

- Nobody, until whoever runs Reflex names them: `REFLEX_FRAMED_BY`, one or more origins with a space between them.
- An origin is written out whole, such as `https://desk.example` or `http://localhost:3000`.
  There is no word for everybody, nor for every host of a domain.
- One over `http` is taken on the same machine alone.
- What is no such origin is left out and written down, and the others count.
- Whoever is named can lay something over a frame, and have somebody press a choice that they do not see.
  So a name is given only to software that one trusts with one's own choices.
  No page of anybody else can show a frame at all.
- A framed page still asks this Reflex alone, and a choice is taken from its own pages alone.

## Behind another server

- Other software may hand the pages of a Reflex on from an address of its own, and show the key itself.
  So a Reflex that only a home network reaches is there wherever that software is.
- It says where they stand there. Only whoever shows a key is believed.

  | Header               | Says                                        | Such as        |
  | -------------------- | ------------------------------------------- | -------------- |
  | `x-forwarded-prefix` | under which path, which it takes off itself | `/reflex`      |
  | `x-forwarded-host`   | at which host, with its port                | `desk.example` |
  | `x-forwarded-proto`  | by which scheme: `https` without it         | `https`        |

- It hands on the `origin` and the `referer` of a browser, so that Reflex still refuses a choice from another site.
- Of its cookies it hands on those that begin with `reflex-`, and no other.
- Every address on a page then begins with that path, and a page may load, ask and send under that path alone.
  Its text keeps the addresses of Reflex itself.
- The software that hands a page on may show it in a frame, without a name in `REFLEX_FRAMED_BY`.
- A page that stands at the origin of other software could do there whatever that software lets its own pages do.
  - No script runs but the one that Reflex itself serves, for no other address is allowed.
  - All that was sent is words, and never a tag.
  - An address of its own, such as `https://reflex.desk.example`, keeps the two apart altogether, and is the better way.
- The key opens all that its account has, so that software has to ask first who is there.

## How fast

What it may cost, and what it does cost, measured on 1 January 2027 in Chromium.
A slow phone is a sixth of a fast processor, on a connection of 1.6 Mbit/s that takes 150 ms there and back.

|                                                        | At most           | Measured                |
| ------------------------------------------------------ | ----------------- | ----------------------- |
| the first view at a host                               | 5 requests, 80 KB | 4 requests, 70 to 94 KB |
| each one after that                                    | 1 request, 50 KB  | 1 request, 22 to 46 KB  |
| first paint on a desktop                               | 100 ms            | 20 to 48 ms             |
| first paint on a slow phone, the first time            | 500 ms            | 392 to 552 ms           |
| first paint on a slow phone, after that                | 300 ms            | 312 to 388 ms           |
| the page hears a press on a slow phone, the first time | 700 ms            | 632 to 720 ms           |
| a choice is answered on a slow phone                   | 500 ms            | 437 ms                  |
| twelve frames at once, until the last one is drawn     | 300 ms            | 188 ms                  |
| twelve frames that nobody sees yet                     | nothing           | nothing                 |

- The bytes are those that a Reflex at home sends, which packs nothing.
  Packed as Cloudflare packs them, the pages of a project are 12 to 17 KB, and the first page of eight projects is 37 KB.
  Two thirds of that are the pictures of those projects, which each first page brings along anew.
- Three things are over what they may cost: the first view of the page of a project, and on a slow phone the first
  paint and the moment at which it hears a press.
- `packages/worker/smoke/framed.test.ts` holds the requests and the bytes on every change.
  A machine of others is too uneven to hold milliseconds.
- A frame with `loading="lazy"` is loaded once it comes near the screen, and one that is not displayed is not loaded.
- A page looks for news once a minute, but in a frame only while that is on the screen.
  It looks at once when it comes back there.

## What a frame changes

- **A look**: a frame may stand open in a corner all day, so it is none.
  The moment since which a page tells is moved only by a page of its own.
  Where a browser does not say when somebody looked, that is the last 24 hours.
- **The time zone**: a browser keeps a cookie of a frame for that host alone (`Partitioned`).
  Where it keeps none, the page is drawn once more with the zone in its address.
- **Light and dark** follow what the other software says of the frame, by `color-scheme` on it, or else the system.
- **Focus**: a page takes the focus only when somebody presses something in it, and its keys work only then.
- **No page is fetched ahead** of a press on its link, for browsers do that for pages of their own alone.
- **Links** lead to other pages in the same frame, and the way back is that of the browser (default).
- **Height** is what the other software gives it, and the page scrolls within that.
  Every page can be read from 320 pixels on.
- **A sign-in** at a hosted Reflex cannot happen in a frame, for GitHub shows itself in none.
  A window [signs in for it](../013-signing-in/signing-in.md#in-a-frame).

## Why it is made this way

The workspace of LiveDoc in Spinner is slow to open. Its own code says why, and measuring it on the same day agrees:

1. **Nothing can start before a ticket is there.**
   A press asks Spinner's server, which starts a program, which asks LiveDoc for a ticket.
   Only then is the address of the frame known.
   Starting that program takes 200 ms before it asks anything.
   Here the address is all there is, and it never changes.
2. **The frame brings an application to show one line.**
   Before it says "Opening" it asks for 53 files, 916 KB packed and 2.8 MB unpacked.
   On a slow phone the last of them is there after 5.3 seconds.
   Here the first answer is the page itself, drawn at the server.
3. **Its steps wait for one another.**
   The ticket is traded for a session, the two pages greet each other, and only then does it load what it shows.
   Here nothing is agreed on: the browser itself knows who may frame it.
4. **It opens at home, and then goes to where somebody was.**
   So it loads two views to show one.
   Here the address is the view.
5. **Each opening begins anew**, because a ticket works once.
   So Spinner never lets that frame go, and it keeps its memory.
   Here the second view costs one request, so a frame can be thrown away and made again.
