# Spots

Where in the makers' own code an error of a browser or a server arose.
Packed code can only name a line of the packed file, and a source map tells which line of the makers that was.
Code that [runs as it is](#code-that-runs-as-it-is) names that line itself.

## What a page tells

- Each error has up to ten spots, those that were called last first (default).
  A spot is a packed file with a line and a column, such as `assets/main-BX3k.js:1:20480`.
- They are read from the stack that the browser itself writes, of which nothing else is sent.
- Only a script of the site itself is named, by its path alone: without the host, and without what follows a `?`.
  Where its scripts lie on another host, or in a folder of their own, that path begins after there.
  The page itself is never named, for its address may hold a word of a user.

## Code that runs as it is

- A server that runs from its source names a line of the makers itself, such as `src/orders.ts:42:7`.
  So nobody hands over anything, and it is kept as it was told.
- It is one by its ending: `.ts`, `.mts`, `.cts`, `.tsx` or `.jsx`.
  A file of JavaScript may be packed as well, so that needs a source map (default).
- Only [the package](../009-sending/server.md#where-an-error-arose) reads the stack, and tells no path above the folder
  of the project.
- Only a server tells such a line, and with a key of its account, unless Reflex is at home.
  Without a key it is dropped and the error counts, for anybody could write a name there.

## What the makers hand over

- The source maps of a version, each with the packed file that it belongs to: `PUT`, at
  `/harbour/maps/<version>/<file>`, with the key of the makers.
- `reflex maps harbour 4.8.1 dist` hands over all that are in a folder and that Reflex does not have yet.
  Most packed files are the same as in the version before, and a source map is kept once for all versions that have it.
  So the command first names every packed file with the SHA-256 of its map: `PUT`, at `/harbour/maps/<version>`.
  Reflex answers with those whose map it lacks.
  A map belongs to the script that names it in its last line, for some packers call it otherwise.
  One that no script names belongs to the script that it is called after.
- A map may be in sections, as Turbopack writes one for each module.
- They reach Reflex before the version comes out, as its vocabulary does.
  One that comes later explains what is told from then on.
- A source map holds the source code itself as well.
  The tool takes that out before anything leaves the machine.
  Reflex drops it from a map that still has it (default).
- One map has at most 8 MB, without the source code (default).
- A site need not show its source maps to anybody else.

## What Reflex does with it

- It looks up the spots of an error when the error comes.
  It keeps one of them: the first that is in the makers' own code.
  Code out of `node_modules` is not, and neither is what a packer adds (default).
  Neither is a file outside of the folder that was packed, as `../src/theme.ts`, for a package brings such paths (default).
  When none is in their own code, the first spot of all is kept.
- What it keeps is a file, a line and a version, such as `src/board.ts:42` in 4.8.1, and how many errors arose there.
- A spot of a file that nobody handed over is dropped, and the error counts without it.
  So no text of a stranger is kept or shown, and a map that is missing loses no error.
- The log of Reflex says of which version a map or a key was missing, never of which file.
- An error is known by its step and its words, and where it arose stands beside that (default).
  Only [an unknown one](problems.md#unknown-errors-in-packed-code) is told apart by the file.

## Where it is read

- The page of a problem and the text of its task name the spots with the most errors, with the version of each.
- An agent opens that line in the commit of that version.

## How long it is kept

- The maps of a version go 30 days after its last message, as its errors do (default).
  One that a later version has as well stays with that.
- A spot of a problem goes 30 days after the last error there, as what it ran on does.
