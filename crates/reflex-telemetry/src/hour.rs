use std::collections::{BTreeMap, HashSet};
use std::time::Duration;

use serde::Serialize;

/// Reflex takes as many errors in one message.
const MOST: usize = 100;

const HOUR: Duration = Duration::from_secs(60 * 60);

/// An error waits this long for others, and a run waits longer, for nobody acts on it.
const ERROR_WAITS: Duration = Duration::from_secs(1);
const RUN_WAITS: Duration = Duration::from_secs(60);

#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize)]
pub(crate) struct ToldError {
    pub(crate) step: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(crate) words: Option<String>,
}

/// What stays the same in each message of a process.
#[derive(Debug, Clone)]
pub(crate) struct Always {
    pub(crate) version: String,
    pub(crate) by: &'static str,
    pub(crate) on: BTreeMap<&'static str, Option<String>>,
}

#[derive(Serialize)]
struct Message<'a> {
    place: &'static str,
    version: &'a str,
    by: &'static str,
    runs: u8,
    errors: Vec<ErrorOn<'a>>,
}

#[derive(Serialize)]
struct ErrorOn<'a> {
    #[serde(flatten)]
    error: &'a ToldError,
    on: &'a BTreeMap<&'static str, Option<String>>,
}

/// What a program told in this hour, and what of it still waits. A program that runs for weeks has a run for each
/// hour in which it did something, and tells the same error once in it, as a tool does in each of its runs.
#[derive(Debug)]
pub(crate) struct Hour {
    always: Always,
    began: Duration,
    ran: bool,
    told: HashSet<ToldError>,
    run_waits: bool,
    errors: Vec<ToldError>,
    due: Option<Duration>,
}

/// All moments are counted from the start of the process, so a clock that is set changes nothing.
impl Hour {
    pub(crate) fn of(always: Always) -> Self {
        Self {
            always,
            began: Duration::ZERO,
            ran: false,
            told: HashSet::new(),
            run_waits: false,
            errors: Vec::new(),
            due: None,
        }
    }

    pub(crate) fn ran(&mut self, now: Duration) {
        self.turn(now);
        if !self.ran {
            self.ran = true;
            self.run_waits = true;
            self.wait(now + RUN_WAITS);
        }
    }

    pub(crate) fn error(&mut self, now: Duration, error: ToldError) {
        self.turn(now);
        if self.told.len() < MOST && self.told.insert(error.clone()) {
            self.errors.push(error);
            self.wait(now + ERROR_WAITS);
        }
    }

    /// When what waits has to be told, if anything does.
    pub(crate) fn due(&self) -> Option<Duration> {
        self.due
    }

    /// All that waits as one message, or `None` when nothing does.
    pub(crate) fn taken(&mut self) -> Option<String> {
        self.due = None;
        let runs = u8::from(std::mem::take(&mut self.run_waits));
        let errors = std::mem::take(&mut self.errors);
        if runs == 0 && errors.is_empty() {
            return None;
        }
        let message = Message {
            place: "machine",
            version: &self.always.version,
            by: self.always.by,
            runs,
            errors: errors
                .iter()
                .map(|error| ErrorOn {
                    error,
                    on: &self.always.on,
                })
                .collect(),
        };
        // Text, numbers and maps of text: serde can always write those.
        serde_json::to_string(&message).ok()
    }

    /// Forgets all of it, as when the owner turns it off.
    pub(crate) fn forget(&mut self) {
        *self = Self {
            began: self.began,
            ..Self::of(self.always.clone())
        };
    }

    fn turn(&mut self, now: Duration) {
        if now >= self.began + HOUR {
            self.began = now;
            self.ran = false;
            self.told.clear();
        }
    }

    fn wait(&mut self, until: Duration) {
        self.due = Some(self.due.map_or(until, |due| due.min(until)));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const fn at(seconds: u64) -> Duration {
        Duration::from_secs(seconds)
    }

    fn hour() -> Hour {
        Hour::of(Always {
            version: "1.2.3".into(),
            by: "person",
            on: BTreeMap::from([("linux", Some("6.8.0".into()))]),
        })
    }

    fn error(step: &str) -> ToldError {
        ToldError {
            step: step.into(),
            words: Some("it broke".into()),
        }
    }

    fn json(message: Option<String>) -> serde_json::Value {
        serde_json::from_str(&message.expect("something waits")).unwrap()
    }

    #[test]
    fn a_run_and_its_errors_go_in_one_message() {
        let mut hour = hour();
        hour.ran(at(1));
        hour.error(at(2), error("load"));
        let unknown = ToldError {
            step: "run".into(),
            words: None,
        };
        hour.error(at(2), unknown);

        let on = serde_json::json!({ "linux": "6.8.0" });
        assert_eq!(
            json(hour.taken()),
            serde_json::json!({
                "place": "machine", "version": "1.2.3", "by": "person", "runs": 1,
                "errors": [
                    { "step": "load", "words": "it broke", "on": on },
                    { "step": "run", "on": on },
                ],
            })
        );
        assert_eq!(hour.taken(), None);
    }

    #[test]
    fn a_flood_is_one_error_and_all_jobs_of_an_hour_are_one_run() {
        let mut hour = hour();
        for second in 0..3000 {
            hour.ran(at(second));
            hour.error(at(second), error("load"));
        }
        let message = json(hour.taken());
        assert_eq!(message["runs"], 1);
        assert_eq!(message["errors"].as_array().unwrap().len(), 1);

        hour.ran(at(3500));
        hour.error(at(3500), error("load"));
        assert_eq!(hour.taken(), None);

        hour.ran(at(3600));
        hour.error(at(3600), error("load"));
        let next = json(hour.taken());
        assert_eq!(next["runs"], 1);
        assert_eq!(next["errors"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn an_error_waits_a_second_and_a_run_a_minute() {
        let mut hour = hour();
        assert_eq!(hour.due(), None);
        hour.ran(at(10));
        assert_eq!(hour.due(), Some(at(70)));
        hour.error(at(20), error("load"));
        assert_eq!(hour.due(), Some(at(21)));
        hour.error(at(21), error("save"));
        assert_eq!(hour.due(), Some(at(21)));
        hour.taken();
        assert_eq!(hour.due(), None);
    }

    #[test]
    fn an_hour_tells_no_more_than_reflex_takes() {
        let mut hour = hour();
        for number in 0..150 {
            hour.error(at(1), error(&number.to_string()));
        }
        assert_eq!(json(hour.taken())["errors"].as_array().unwrap().len(), MOST);
    }

    #[test]
    fn what_waits_is_forgotten_when_it_is_turned_off() {
        let mut hour = hour();
        hour.ran(at(1));
        hour.error(at(1), error("load"));
        hour.forget();
        assert_eq!(hour.taken(), None);
        assert_eq!(hour.due(), None);
    }
}
