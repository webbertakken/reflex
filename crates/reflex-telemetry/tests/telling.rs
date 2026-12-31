//! What a program tells, from its first call to the message that is posted.

use std::sync::mpsc::{channel, Receiver};
use std::time::Duration;

use reflex_telemetry::{Answer, Cause, Reflex, Said, Settings, Surroundings, Vocabulary};
use serde_json::Value;
use tracing_subscriber::prelude::*;

const SOON: Duration = Duration::from_secs(10);

const VOCABULARY: &str = r#"{
  "users": "visits",
  "steps": ["run", "panic", "host load", "lending", "ws", "tests/telling.rs"],
  "platforms": ["linux", "macos", "windows"],
  "sentences": [
    { "words": "could not read [file]", "owner": "project" },
    { "words": "disk full", "owner": "user" }
  ]
}"#;

fn started(cause: Cause, said: Option<Said>, answer: Option<bool>) -> (Reflex, Receiver<Value>) {
    let (posts, posted) = channel();
    let reflex = Reflex::start(Settings {
        version: "1.2.3".into(),
        vocabulary: Vocabulary::from_json(VOCABULARY).unwrap(),
        surroundings: Surroundings { cause, said },
        answer,
        post: Box::new(move |message| {
            posts.send(serde_json::from_str(message).unwrap()).unwrap();
            Ok(Answer {
                status: 200,
                words: String::new(),
            })
        }),
    });
    (reflex, posted)
}

fn allowed() -> (Reflex, Receiver<Value>) {
    started(Cause::Person, None, Some(true))
}

/// The step and the words of each error in the one message that waits.
fn errors(reflex: &Reflex, posted: &Receiver<Value>) -> Vec<(String, Option<String>)> {
    assert!(reflex.end(SOON));
    let message = posted.try_recv().expect("a message was posted");
    let text = |value: &Value| value.as_str().map(str::to_string);
    message["errors"]
        .as_array()
        .unwrap()
        .iter()
        .map(|error| (text(&error["step"]).unwrap(), text(&error["words"])))
        .collect()
}

fn told(step: &str, words: Option<&str>) -> (String, Option<String>) {
    (step.into(), words.map(str::to_string))
}

#[test]
fn both_languages_find_the_same_sentences() {
    let cases: Vec<Value> = serde_json::from_str(include_str!("sentences.json")).unwrap();
    for case in cases {
        let words = case["words"].as_str().unwrap();
        let list = serde_json::json!({ "steps": ["run"], "sentences": [{ "words": words }] });
        let vocabulary = Vocabulary::from_json(&list.to_string()).unwrap();
        let found = vocabulary.sentence_in(case["text"].as_str().unwrap());
        assert_eq!(found.is_some(), case["found"] == true, "{case}");
    }
}

#[test]
fn a_long_line_that_nearly_holds_a_sentence_is_read_once() {
    let list =
        r#"{"steps":["run"],"sentences":[{"words":"can't find [name] in [file] of [folder]"}]}"#;
    let vocabulary = Vocabulary::from_json(list).unwrap();
    assert_eq!(
        vocabulary.sentence_in(&"can't find x in ".repeat(20_000)),
        None
    );
}

#[test]
fn an_error_event_is_told_by_its_step_and_its_known_words_alone() {
    let (reflex, posted) = allowed();
    let subscriber = tracing_subscriber::registry().with(reflex.layer());
    tracing::subscriber::with_default(subscriber, || {
        let path = "/home/anna/secret.toml";
        tracing::error!(target: "worker::host", op = "load", path, "could not read {path}");
        tracing::error!(target: "worker::lending", op = "start", error = %"disk full", "no luck");
        tracing::error!(target: "worker", op = %"ws", "anna's words");
        tracing::error!(target: "elsewhere", "anna's words");
        tracing::warn!(target: "worker::host", op = "load", "disk full");
    });

    assert!(reflex.end(SOON));
    let message = posted.try_recv().unwrap();
    assert!(!message.to_string().contains("anna"));
    let steps: Vec<_> = message["errors"]
        .as_array()
        .unwrap()
        .iter()
        .map(|e| (&e["step"], &e["words"]))
        .collect();
    assert_eq!(
        serde_json::json!(steps),
        serde_json::json!([
            ["host load", "could not read [file]"],
            ["lending", "disk full"],
            ["ws", null],
            ["run", null],
        ])
    );
}

#[test]
fn an_error_is_told_within_moments_by_itself() {
    let (reflex, posted) = allowed();
    reflex.error(&["lending"], "disk full");
    let message = posted.recv_timeout(SOON).unwrap();
    assert_eq!(message["errors"][0]["step"], "lending");
    assert_eq!(message["runs"], 0);
}

#[test]
fn nothing_is_told_before_somebody_answered() {
    let (reflex, posted) = started(Cause::Person, None, None);
    reflex.ran();
    reflex.error(&["lending"], "disk full");
    assert!(!reflex.is_on() && !reflex.end(SOON));

    assert!(reflex.turn(true));
    reflex.error(&["ws"], "disk full");
    assert_eq!(errors(&reflex, &posted), [told("ws", Some("disk full"))]);

    reflex.error(&["lending"], "disk full");
    assert!(reflex.turn(false));
    assert!(reflex.turn(true));
    assert!(reflex.end(SOON));
    assert!(posted.try_recv().is_err());
}

#[test]
fn nobody_overrules_the_environment() {
    let (off, _) = started(Cause::Person, Some(Said::Off), Some(true));
    assert!(!off.is_on() && !off.turn(true) && off.turn(false) && !off.is_on());
    let (on, _) = started(Cause::Person, Some(Said::On), Some(false));
    assert!(on.is_on() && !on.turn(false) && on.turn(true));
    let (test, _) = started(Cause::Test, None, Some(true));
    assert!(!test.is_on());
    let (printed, posted) = started(Cause::Person, Some(Said::Print), None);
    printed.ran();
    assert!(printed.end(SOON));
    assert!(posted.try_recv().is_err());
}

#[test]
fn a_silent_one_does_nothing() {
    let silent = Reflex::silent();
    silent.ran();
    silent.error(&["ws"], "disk full");
    assert!(!silent.is_on() && !silent.turn(true) && silent.turn(false) && !silent.end(SOON));
}

#[test]
fn a_panic_is_told_by_its_file() {
    let (reflex, posted) = allowed();
    let layer = reflex.layer();
    // As a program does that logs its panics by itself.
    std::panic::set_hook(Box::new(|_| tracing::error!("it panicked")));
    reflex.hear_panics();
    let ended = std::thread::spawn(|| {
        tracing::subscriber::with_default(tracing_subscriber::registry().with(layer), || {
            panic!("anna's words")
        })
    })
    .join();
    assert!(ended.is_err());

    let message = posted.try_recv().expect("told before the thread ended");
    let step = message["errors"][0]["step"].as_str().unwrap();
    assert!(step.ends_with("telling.rs") || step == "panic", "{step}");
    assert!(!message.to_string().contains("anna"));
    assert!(reflex.end(SOON));
    assert!(posted.try_recv().is_err(), "a panic is told once");
}

/// `packages/messages/src/message.test.ts` holds the same file against what Reflex takes.
#[test]
fn a_message_is_what_reflex_reads() {
    let (reflex, posted) = allowed();
    reflex.ran();
    reflex.error(&["host load"], "could not read a.toml");
    reflex.error(&["nowhere"], "anna's words");
    assert!(reflex.end(SOON));

    let mut message = posted.try_recv().unwrap();
    for error in message["errors"].as_array_mut().unwrap() {
        assert_eq!(error["on"].as_object().unwrap().len(), 1);
        error["on"] = serde_json::json!({ "linux": "6.8.0" });
    }
    let expected: Value = serde_json::from_str(include_str!("message.json")).unwrap();
    assert_eq!(message, expected);
}

#[test]
fn a_reflex_that_is_away_holds_nothing_up() {
    let answers = [
        Err("away".to_string()),
        Ok((500, "")),
        Ok((400, "runs has to be 0 or 1")),
        Ok((200, "Left out: errors.0")),
    ];
    let (told, was_told) = channel();
    let mut answers = answers.into_iter();
    let reflex = Reflex::start(Settings {
        version: "1.2.3".into(),
        vocabulary: Vocabulary::from_json(VOCABULARY).unwrap(),
        surroundings: Surroundings {
            cause: Cause::Person,
            said: None,
        },
        answer: Some(true),
        post: Box::new(move |_| {
            told.send(()).unwrap();
            let answer = answers.next().expect("no message is sent twice");
            answer.map(|(status, words)| Answer {
                status,
                words: words.into(),
            })
        }),
    });
    for step in ["ws", "lending", "host load", "run"] {
        reflex.error(&[step], "");
        assert!(reflex.end(SOON));
    }
    assert_eq!(was_told.try_iter().count(), 4);
}
