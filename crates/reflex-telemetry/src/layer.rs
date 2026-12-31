use std::fmt::{self, Write as _};

use tracing::field::{Field, Visit};
use tracing::{Event, Level, Subscriber};
use tracing_subscriber::layer::{Context, Layer};

use crate::Reflex;

/// Tells Reflex of every `tracing::error!`. Its step is the module and the `op` of the event, as in `host load`,
/// or the module alone, or the `op` alone: the first of these that the vocabulary lists.
pub struct ReflexLayer {
    reflex: Reflex,
}

impl ReflexLayer {
    pub(crate) fn of(reflex: Reflex) -> Self {
        Self { reflex }
    }
}

impl<S: Subscriber> Layer<S> for ReflexLayer {
    fn on_event(&self, event: &Event<'_>, _: Context<'_, S>) {
        if *event.metadata().level() != Level::ERROR || !self.reflex.is_on() {
            return;
        }
        // What is logged of a panic is that panic, which was told already.
        if std::thread::panicking() && self.reflex.hears_panics() {
            return;
        }
        let mut said = Said::default();
        event.record(&mut said);
        let target = event.metadata().target();
        let module = target.split_once("::").map_or(target, |(_, module)| module);
        let both = format!("{module} {}", said.op);
        self.reflex
            .error(&[both.as_str(), module, said.op.as_str()], &said.text);
    }
}

/// What an event says, each field on a line of its own. It is only read on this machine.
#[derive(Default)]
struct Said {
    op: String,
    text: String,
}

impl Visit for Said {
    fn record_str(&mut self, field: &Field, value: &str) {
        if field.name() == "op" {
            self.op = value.to_string();
        }
        self.text.push_str(value);
        self.text.push('\n');
    }

    fn record_debug(&mut self, field: &Field, value: &dyn fmt::Debug) {
        if field.name() == "op" {
            self.op = format!("{value:?}");
        }
        // Writing to a `String` never fails; a value that cannot be written leaves its line out.
        let _ = writeln!(self.text, "{value:?}");
    }
}
