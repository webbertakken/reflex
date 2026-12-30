# The face of a project

What a project is called and what it looks like, for whoever knows it by its own name and picture.
Its address stays what it is: agents, links and messages go by that alone.

```json
{
  "name": "Harbour",
  "picture": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0i…"
}
```

## What it holds

- `name` is what people call it, in at most 40 letters.
- `picture` is an SVG or a PNG of at most 8 KB (default), square, that can be told on dark and on light.
  Without one the first letters of its name stand in its place.
- A project without a face has the last part of its address for a name.

## Where it stands

- Wherever a page names the project: in its [lane](../004-interface-design/pages.md#the-lanes), at its own page,
  and beside each thing to decide or to look at.
  It is the same everywhere, so that a project is known before its name is read.
- The first page as a text has the name behind the address: `mona/harbour (Harbour)`.
- Never in a message, and never in an address.

## How it is kept

- Its makers hand it over with their key, in the place of the one before:
  `reflex face mona/harbour Harbour logo.svg`, or `PUT /mona/harbour/face`.
- It lies with what else is kept of the project, and goes with it.
- A picture that somebody sent is only ever shown as a picture, `<image href="data:…">`.
  A browser runs nothing in it, and lets it ask for nothing.
- A page has each picture once, and shows it again wherever it belongs.
- What is neither an SVG nor a PNG is refused, whatever it calls itself.
