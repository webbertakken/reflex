use std::fmt;

use serde::Deserialize;

use crate::sentence::Sentence;

/// The step of an error that fits none of the vocabulary, as in the tools of the package for Node.
pub(crate) const RUN: &str = "run";

/// All that a program may tell: the same file that its makers hand to Reflex with `reflex vocabulary`.
#[derive(Debug, Clone)]
pub struct Vocabulary {
    steps: Vec<String>,
    platforms: Vec<String>,
    sentences: Vec<Sentence>,
}

/// Why a text is no vocabulary.
#[derive(Debug)]
pub struct NotAVocabulary(String);

impl fmt::Display for NotAVocabulary {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "not a vocabulary of Reflex: {}", self.0)
    }
}

impl std::error::Error for NotAVocabulary {}

#[derive(Deserialize)]
struct Written {
    steps: Vec<String>,
    #[serde(default)]
    platforms: Vec<String>,
    #[serde(default)]
    sentences: Vec<WrittenSentence>,
}

#[derive(Deserialize)]
struct WrittenSentence {
    words: String,
}

impl Vocabulary {
    /// Reads the JSON that Reflex reads as well. It has to have the step `run`, for whatever fits no other.
    pub fn from_json(json: &str) -> Result<Self, NotAVocabulary> {
        let written: Written =
            serde_json::from_str(json).map_err(|error| NotAVocabulary(error.to_string()))?;
        if !written.steps.iter().any(|step| step == RUN) {
            return Err(NotAVocabulary(format!("its steps lack `{RUN}`")));
        }
        Ok(Self {
            steps: written.steps,
            platforms: written.platforms,
            sentences: written
                .sentences
                .iter()
                .filter_map(|sentence| Sentence::of(&sentence.words))
                .collect(),
        })
    }

    /// The first of these steps that is listed, or `run`.
    pub(crate) fn step(&self, candidates: &[&str]) -> String {
        candidates
            .iter()
            .find(|candidate| self.steps.iter().any(|step| step == *candidate))
            .unwrap_or(&RUN)
            .to_string()
    }

    pub(crate) fn has_platform(&self, name: &str) -> bool {
        self.platforms.iter().any(|platform| platform == name)
    }

    /// The first known sentence of the list that this text holds, or `None` when the error is unknown.
    /// Nothing else of the text may leave the machine.
    pub fn sentence_in(&self, text: &str) -> Option<&str> {
        let plain = without_colours(text);
        let lines: Vec<&str> = plain.split('\n').map(str::trim).collect();
        self.sentences
            .iter()
            .find(|sentence| lines.iter().any(|line| sentence.is_in(line)))
            .map(Sentence::words)
    }
}

/// Takes out the colours that a terminal shows and a log keeps, such as `ESC[31;1m`.
fn without_colours(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find("\u{1b}[") {
        plain.push_str(&rest[..at]);
        let code = &rest[at + 2..];
        let end = code
            .find(|c: char| !c.is_ascii_digit() && c != ';')
            .unwrap_or(code.len());
        rest = match code[end..].strip_prefix('m') {
            Some(after) => after,
            None => {
                plain.push_str("\u{1b}[");
                code
            }
        };
    }
    plain.push_str(rest);
    plain
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_text_that_is_no_vocabulary_says_why() {
        let no_json = Vocabulary::from_json("{").unwrap_err().to_string();
        assert!(no_json.starts_with("not a vocabulary of Reflex: "));

        let no_run = Vocabulary::from_json(r#"{"steps":["load"]}"#).unwrap_err();
        assert_eq!(
            no_run.to_string(),
            "not a vocabulary of Reflex: its steps lack `run`"
        );
    }

    #[test]
    fn a_step_that_is_not_listed_is_never_told() {
        let vocabulary = Vocabulary::from_json(r#"{"steps":["run","host load"]}"#).unwrap();
        assert_eq!(vocabulary.step(&["host load", "host"]), "host load");
        assert_eq!(vocabulary.step(&["/home/anna"]), "run");
    }

    #[test]
    fn only_a_whole_colour_is_taken_out() {
        assert_eq!(without_colours("a\u{1b}[31;1mb\u{1b}[0m"), "ab");
        assert_eq!(without_colours("a\u{1b}[2Kb"), "a\u{1b}[2Kb");
        assert_eq!(without_colours("a\u{1b}[31"), "a\u{1b}[31");
    }
}
