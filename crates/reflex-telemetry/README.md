# reflex-telemetry

Tells [Reflex](https://github.com/webbertakken/reflex) what goes wrong in a Rust program that runs for long, such as a daemon or a tray application.
It sends known words only, and never who uses it.

```rust,no_run
use reflex_telemetry::{Answer, Reflex, Settings, Surroundings, Vocabulary};
use tracing_subscriber::prelude::*;

# fn post(address: &str, message: &str) -> Result<Answer, String> { Err(String::new()) }
# fn what_the_owner_answered() -> Option<bool> { None }
let vocabulary = Vocabulary::from_json(r#"{
  "users": "visits",
  "steps": ["run", "panic", "host load"],
  "platforms": ["linux", "macos", "windows"],
  "sentences": [{ "words": "could not read [file]", "owner": "project" }]
}"#)?;

let reflex = Reflex::start(Settings {
    version: env!("CARGO_PKG_VERSION").into(),
    vocabulary,
    surroundings: Surroundings::here(),
    // `None` until somebody was asked: nothing is told before that.
    answer: what_the_owner_answered(),
    // JSON, with the HTTP client that the program has already.
    post: Box::new(|message| post("https://reflex.example/mona/harbour", message)),
});
reflex.hear_panics();
tracing_subscriber::registry().with(reflex.layer()).init();

tracing::error!(target: "harbour::host", op = "load", "could not read {}", "/home/anna/boat.toml");
// Told: the step `host load`, and `could not read [file]`. The path stays here.

reflex.ran(); // A job is done.
reflex.end(std::time::Duration::from_secs(2)); // Before `process::exit`.
# Ok::<(), reflex_telemetry::NotAVocabulary>(())
```

- The vocabulary is the file that you hand to Reflex: `reflex vocabulary mona/harbour vocabulary.json`.
- A word that is not in it never leaves the machine. An error without a known sentence is told as unknown, with its step.
- The same error is told once an hour, and each hour in which something ran is one run.
- `REFLEX_TELEMETRY=1` says yes without a question, `REFLEX_TELEMETRY=0` and `DO_NOT_TRACK=1` turn it off, and
  `REFLEX_TELEMETRY=print` writes what would be sent. No answer of `turn` overrules them.
- What `cargo test` and `cargo run` start tells nothing.
- [What it tells, and when](https://github.com/webbertakken/reflex/blob/main/docs/specs/009-sending/program.md).
