# Release the crate

How a new version of [`reflex-telemetry`](../specs/009-sending/program.md) comes to crates.io.

1. Read what changed in `crates/reflex-telemetry` since its last tag.
2. Choose the number as for [the package](release-the-package.md): a break takes the middle one while the first is 0.
3. Hold what is sent against [messages](../specs/009-sending/messages.md): an older version goes on sending what it sent.
4. Run `cargo package --list` there, and read the list.
5. Change `version` in its `Cargo.toml` and run `cargo check`, in a pull request that says what somebody notices.
6. Once that is on `main` and green, tag its commit with `crate-v` and the number, and push the tag.
   `.github/workflows/publish-crate.yml` does the rest, and refuses a tag that is not on `main` or has another number.
7. Look at the version on crates.io.

## Gotchas

- A version is for good: crates.io takes no number a second time, and a yanked one stays readable.
- crates.io trusts one workflow of one repository by its file name, so no token of it is kept anywhere.
  Another name for `publish-crate.yml` needs another trust first.
- A repository that refuses young versions sees it days later, or names it as an exception.
