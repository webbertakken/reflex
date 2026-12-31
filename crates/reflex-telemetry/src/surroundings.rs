/// Who started the program.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Cause {
    /// Somebody.
    Person,
    /// Whatever runs without anybody asking at that moment, such as a build.
    Pipeline,
    /// An agent that writes code.
    Agent,
    /// A test, which tells nothing.
    Test,
}

impl Cause {
    pub(crate) fn word(self) -> &'static str {
        match self {
            Self::Person => "person",
            Self::Pipeline => "pipeline",
            Self::Agent => "agent",
            Self::Test => "test",
        }
    }
}

/// What somebody said of telling in the environment.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Said {
    /// `REFLEX_TELEMETRY=1`: yes, without a question.
    On,
    /// `REFLEX_TELEMETRY=0` or `DO_NOT_TRACK=1`: no, whatever else says yes.
    Off,
    /// `REFLEX_TELEMETRY=print`: written on the error output, and sent nowhere.
    Print,
}

/// The same variables that the package for Node reads, and those that Cargo sets.
const OF_TESTS: [&str; 3] = ["CARGO_MANIFEST_DIR", "NEXTEST", "VITEST"];
const OF_AGENTS: [&str; 13] = [
    "AI_AGENT",
    "AUGMENT_AGENT",
    "CLAUDECODE",
    "CLAUDE_CODE",
    "CODEX_SANDBOX",
    "CODEX_THREAD_ID",
    "COPILOT_AGENT",
    "COPILOT_CLI",
    "CURSOR_AGENT",
    "GEMINI_CLI",
    "JUNIE_DATA",
    "OPENCODE",
    "PI_SESSION_ID",
];
const OF_PIPELINES: [&str; 5] = [
    "CI",
    "CODEBUILD_BUILD_ID",
    "JENKINS_URL",
    "TEAMCITY_VERSION",
    "TF_BUILD",
];

fn says_no(value: &str) -> bool {
    ["", "0", "false", "no", "off"].contains(&value.trim().to_lowercase().as_str())
}

/// What the environment says of who started the program, and of whether it may tell anything.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Surroundings {
    /// Who started it.
    pub cause: Cause,
    /// What was said, or `None` when nothing was.
    pub said: Option<Said>,
}

impl Surroundings {
    /// Reads the environment of this process.
    pub fn here() -> Self {
        Self::of(|name| std::env::var(name).ok())
    }

    /// Reads any environment. What cargo starts, as `cargo test` and `cargo run` do, is a test.
    pub fn of(variable: impl Fn(&str) -> Option<String>) -> Self {
        let is_set = |name: &str| variable(name).is_some_and(|value| !says_no(&value));
        let any = |names: &[&str]| names.iter().any(|name| is_set(name));
        let cause = if any(&OF_TESTS) {
            Cause::Test
        } else if any(&OF_AGENTS) {
            Cause::Agent
        } else if any(&OF_PIPELINES) {
            Cause::Pipeline
        } else {
            Cause::Person
        };
        let told = variable("REFLEX_TELEMETRY");
        let said = match told.as_deref() {
            Some(value) if says_no(value) => Some(Said::Off),
            _ if is_set("DO_NOT_TRACK") => Some(Said::Off),
            Some(value) if value.trim().eq_ignore_ascii_case("print") => Some(Said::Print),
            Some(_) => Some(Said::On),
            None => None,
        };
        Self { cause, said }
    }

    /// What the environment decides by itself, or `None` when it is for the owner of the machine to answer.
    pub fn decides(self) -> Option<bool> {
        match (self.said, self.cause) {
            (Some(said), _) => Some(said != Said::Off),
            (None, Cause::Test) => Some(false),
            (None, Cause::Pipeline) => Some(true),
            (None, Cause::Person | Cause::Agent) => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with(variables: &[(&str, &str)]) -> Surroundings {
        Surroundings::of(|name| {
            variables
                .iter()
                .find(|(key, _)| *key == name)
                .map(|(_, value)| value.to_string())
        })
    }

    #[test]
    fn it_knows_who_started_the_program() {
        assert_eq!(with(&[]).cause, Cause::Person);
        assert_eq!(with(&[("CI", "true")]).cause, Cause::Pipeline);
        assert_eq!(with(&[("CI", "false")]).cause, Cause::Person);
        let agent = [("CI", "true"), ("CLAUDECODE", "1")];
        assert_eq!(with(&agent).cause, Cause::Agent);
        let test = [("CLAUDECODE", "1"), ("CARGO_MANIFEST_DIR", "/a")];
        assert_eq!(with(&test).cause, Cause::Test);
    }

    #[test]
    fn whoever_says_no_anywhere_is_heard() {
        assert_eq!(with(&[("REFLEX_TELEMETRY", "0")]).said, Some(Said::Off));
        let both = [("REFLEX_TELEMETRY", "1"), ("DO_NOT_TRACK", "1")];
        assert_eq!(with(&both).said, Some(Said::Off));
        assert_eq!(with(&[("REFLEX_TELEMETRY", "1")]).said, Some(Said::On));
        assert_eq!(
            with(&[("REFLEX_TELEMETRY", "Print")]).said,
            Some(Said::Print)
        );
        assert_eq!(with(&[("DO_NOT_TRACK", "0")]).said, None);
    }

    #[test]
    fn only_the_owner_can_answer_where_nothing_was_said() {
        assert_eq!(with(&[]).decides(), None);
        assert_eq!(with(&[("CLAUDECODE", "1")]).decides(), None);
        assert_eq!(with(&[("CI", "1")]).decides(), Some(true));
        assert_eq!(with(&[("NEXTEST", "1")]).decides(), Some(false));
        let tried = [("NEXTEST", "1"), ("REFLEX_TELEMETRY", "print")];
        assert_eq!(with(&tried).decides(), Some(true));
        let refused = [("CI", "1"), ("DO_NOT_TRACK", "1")];
        assert_eq!(with(&refused).decides(), Some(false));
    }

    #[test]
    fn each_cause_has_the_word_that_reflex_knows() {
        let words = [Cause::Person, Cause::Pipeline, Cause::Agent, Cause::Test].map(Cause::word);
        assert_eq!(words, ["person", "pipeline", "agent", "test"]);
    }
}
