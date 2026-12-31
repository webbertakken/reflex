#![doc = include_str!("../README.md")]

mod hour;
mod layer;
mod platform;
mod sentence;
mod surroundings;
mod vocabulary;

use std::panic::PanicHookInfo;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{sync_channel, Receiver, RecvTimeoutError, SyncSender};
use std::sync::Arc;
use std::time::{Duration, Instant};

use hour::{Always, Hour, ToldError};

pub use layer::ReflexLayer;
pub use surroundings::{Cause, Said, Surroundings};
pub use vocabulary::{NotAVocabulary, Vocabulary};

/// So many wait at most for the thread that sends. What comes beyond that is lost, and holds nothing up.
const ROOM: usize = 256;

/// How long a process that panics waits until that is told.
const PATIENCE: Duration = Duration::from_secs(2);

/// What Reflex answered: the status, and its words.
pub struct Answer {
    /// The status of HTTP.
    pub status: u16,
    /// The body.
    pub words: String,
}

/// Posts a message, which is JSON, to the address of the project, and gives back the answer or why there is none.
pub type Post = Box<dyn FnMut(&str) -> Result<Answer, String> + Send>;

/// What a program says once, as it starts.
pub struct Settings {
    /// The version of the program, such as `1.4.0`.
    pub version: String,
    /// All that it may tell.
    pub vocabulary: Vocabulary,
    /// What the environment says.
    pub surroundings: Surroundings,
    /// What the owner of this machine answered, or `None` when nobody was asked yet: then nothing is told.
    pub answer: Option<bool>,
    /// How a message gets there. It is called on a thread of its own, and only when there is something to send.
    pub post: Post,
}

enum Told {
    Ran,
    Error(ToldError),
    Forget,
    /// Send all that waits, and say when that is done.
    End(SyncSender<()>),
}

struct Teller {
    is_on: AtomicBool,
    hears_panics: AtomicBool,
    decided: Option<bool>,
    vocabulary: Vocabulary,
    told: SyncSender<Told>,
}

/// Tells Reflex what goes wrong. Each clone tells through the same thread; it never panics and never waits.
#[derive(Clone)]
pub struct Reflex {
    teller: Option<Arc<Teller>>,
}

impl Reflex {
    /// Starts to tell, as far as the environment and the owner allow it.
    pub fn start(settings: Settings) -> Self {
        let Settings {
            version,
            vocabulary,
            surroundings,
            answer,
            post,
        } = settings;
        let decided = surroundings.decides();
        let hour = Hour::of(Always {
            version,
            by: surroundings.cause.word(),
            on: platform::runs_on(&vocabulary),
        });
        let way = if surroundings.said == Some(Said::Print) {
            Way::Print
        } else {
            Way::Post(post)
        };
        let (told, hears) = sync_channel(ROOM);
        let started = std::thread::Builder::new()
            .name("reflex".into())
            .spawn(move || tell(&hears, hour, way));
        if let Err(error) = started {
            tracing::warn!(%error, "Reflex hears nothing of this program: its thread did not start");
            return Self::silent();
        }
        Self {
            teller: Some(Arc::new(Teller {
                is_on: AtomicBool::new(decided.or(answer).unwrap_or(false)),
                hears_panics: AtomicBool::new(false),
                decided,
                vocabulary,
                told,
            })),
        }
    }

    /// One that tells nothing, whatever is asked of it.
    pub fn silent() -> Self {
        Self { teller: None }
    }

    /// Whether anything is told now.
    pub fn is_on(&self) -> bool {
        self.teller
            .as_ref()
            .is_some_and(|teller| teller.is_on.load(Ordering::Relaxed))
    }

    /// The answer of the owner, or a new one. It says whether that is what happens now, for nobody overrules the
    /// environment. What waits as it turns off is forgotten.
    pub fn turn(&self, on: bool) -> bool {
        let Some(teller) = &self.teller else {
            return !on;
        };
        if let Some(decided) = teller.decided {
            return decided == on;
        }
        if teller.is_on.swap(on, Ordering::Relaxed) && !on {
            self.tell(Told::Forget);
        }
        true
    }

    /// Something that the program was asked to do is done, well or badly. Each hour with such a thing is one run,
    /// and runs without an error are what proves a repair.
    pub fn ran(&self) {
        if self.is_on() {
            self.tell(Told::Ran);
        }
    }

    /// An error: the steps that it may have, the best first, and all that it says. Of that text only a known
    /// sentence is told, and of the steps only one that is listed.
    pub fn error(&self, steps: &[&str], text: &str) {
        let Some(teller) = self.teller.as_ref().filter(|_| self.is_on()) else {
            return;
        };
        self.tell(Told::Error(ToldError {
            step: teller.vocabulary.step(steps),
            words: teller.vocabulary.sentence_in(text).map(str::to_string),
        }));
    }

    /// Every `tracing::error!` from now on.
    pub fn layer(&self) -> ReflexLayer {
        ReflexLayer::of(self.clone())
    }

    /// Every panic from now on, before what was done with it so far. Its step is the file, as in `src/host.rs`,
    /// when that is listed. A process may end by it, so it waits two seconds at most until it is told.
    pub fn hear_panics(&self) {
        if let Some(teller) = &self.teller {
            teller.hears_panics.store(true, Ordering::Relaxed);
        }
        let (reflex, before) = (self.clone(), std::panic::take_hook());
        std::panic::set_hook(Box::new(move |panic| {
            reflex.panicked(panic);
            before(panic);
        }));
    }

    fn hears_panics(&self) -> bool {
        self.teller
            .as_ref()
            .is_some_and(|teller| teller.hears_panics.load(Ordering::Relaxed))
    }

    fn panicked(&self, panic: &PanicHookInfo<'_>) {
        let file = panic
            .location()
            .map(|location| location.file().replace('\\', "/"))
            .unwrap_or_default();
        let payload = panic.payload();
        let text = payload
            .downcast_ref::<&str>()
            .copied()
            .or_else(|| payload.downcast_ref::<String>().map(String::as_str))
            .unwrap_or_default();
        self.error(&[&file, "panic"], text);
        self.end(PATIENCE);
    }

    /// Sends all that waits, for a process that is about to end. It says whether that was done in this time.
    pub fn end(&self, patience: Duration) -> bool {
        // The thread that sends would wait for itself.
        if !self.is_on() || std::thread::current().name() == Some("reflex") {
            return false;
        }
        let (done, is_done) = sync_channel(1);
        self.tell(Told::End(done)) && is_done.recv_timeout(patience).is_ok()
    }

    fn tell(&self, told: Told) -> bool {
        self.teller
            .as_ref()
            .is_some_and(|teller| teller.told.try_send(told).is_ok())
    }
}

enum Way {
    Post(Post),
    Print,
}

impl Way {
    /// What Reflex did not take, or left out. A message is never sent twice.
    fn send(&mut self, message: &str) -> Result<(), String> {
        let Self::Post(post) = self else {
            eprintln!("What Reflex would be told: {message}");
            return Ok(());
        };
        match post(message)? {
            Answer { status: 200, words } if words.starts_with("Left out: ") => Err(words),
            Answer { status, .. } if (200..300).contains(&status) => Ok(()),
            Answer { status: 400, words } => Err(words),
            Answer { status, .. } => Err(format!("it answered {status}")),
        }
    }
}

/// Runs until the last `Reflex` is gone.
fn tell(hears: &Receiver<Told>, mut hour: Hour, mut way: Way) {
    let start = Instant::now();
    let mut lost: u32 = 0;
    let mut send = |hour: &mut Hour| {
        let Some(message) = hour.taken() else { return };
        if let Err(why) = way.send(&message) {
            lost = lost.saturating_add(1);
            // Ever fewer lines of what happens often.
            if lost.is_power_of_two() {
                tracing::warn!(
                    why,
                    times = lost,
                    "Reflex did not take all that this program told"
                );
            }
        }
    };
    loop {
        let told = match hour.due() {
            Some(due) => hears.recv_timeout(due.saturating_sub(start.elapsed())),
            None => hears.recv().map_err(|_| RecvTimeoutError::Disconnected),
        };
        match told {
            Ok(Told::Ran) => hour.ran(start.elapsed()),
            Ok(Told::Error(error)) => hour.error(start.elapsed(), error),
            Ok(Told::Forget) => hour.forget(),
            Ok(Told::End(done)) => {
                send(&mut hour);
                // Whoever asked may have run out of patience.
                let _ = done.try_send(());
            }
            Err(RecvTimeoutError::Timeout) => send(&mut hour),
            Err(RecvTimeoutError::Disconnected) => return send(&mut hour),
        }
        // Errors that keep coming never put off what is due.
        if hour.due().is_some_and(|due| due <= start.elapsed()) {
            send(&mut hour);
        }
    }
}
