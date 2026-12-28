# Release the package

How a new version of [`@webbertakken/reflex`](../specs/009-sending/package.md) comes to npm.

1. Read what changed in `packages/reflex` and in the packages that it uses since the last tag.
2. Choose the number: the last one for a repair, the middle one for anything new or for anything that somebody has to change.
   As long as the first one is 0, a change that breaks something takes the middle one as well.
3. Hold [the address of a repository](../specs/009-sending/tool.md#the-address-of-a-repository) against the last version.
   What came out for an address then has to come out now, or every repository looks new.
4. Hold what is sent against [messages](../specs/009-sending/messages.md): an older version goes on sending what it sent.
5. Build it with `yarn workspace @webbertakken/reflex build`, and run `npm pack --dry-run` in `packages/reflex/dist`.
   Read the list, and open each file that was not there before.
6. Install the packed file in an empty folder, and import each door there.
7. Measure the start of a tool against the last version, both in turn, for a busy machine is slow for both.
8. Change `version` in `packages/reflex/package.json` in a pull request, and say in it what somebody notices.
9. Once that is on `main` and green, tag its commit with `v` and the number, and push the tag.
   `.github/workflows/publish.yml` does the rest, and refuses a tag that is not on `main` or has another number.
10. Look at the version on npm: it says there from which commit it was built.
11. Install it from there in an empty folder, and import each door once more.

## Gotchas

- A version is for good: npm takes no other content for the same number, and no number a second time.
- npm looks for malware before it hands a new version out, which took five minutes for 0.1.0 and can take longer.
  Until then the version answers with 404, though `npm dist-tag ls` names it already.
- npm trusts one file of one repository, by its name.
  Another name for `publish.yml` needs another trust first, and that has to publish within two days or it lapses.
- A repository that refuses young versions, as `npmMinimalAgeGate` of Yarn does, sees it days later.
- mise puts its own Node before that of a shell inside `mise exec`, so look at `node -v` before you believe a trial.
