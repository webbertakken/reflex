/// A sentence that the program may write in an error, with a blank for each word of somebody else, as in
/// `can't load [file]`. It is found as `RecognisedSentence` of the package for Node finds it:
/// `tests/sentences.json` holds what both must say.
#[derive(Debug, Clone)]
pub(crate) struct Sentence {
    words: String,
    /// What stands around its blanks, letter for letter.
    parts: Vec<String>,
}

impl Sentence {
    /// `None` when it is all blanks, for that would be found in anything.
    pub(crate) fn of(words: &str) -> Option<Self> {
        let parts = parts_of(words);
        parts.iter().any(|part| !part.is_empty()).then(|| Self {
            words: words.to_string(),
            parts,
        })
    }

    pub(crate) fn words(&self) -> &str {
        &self.words
    }

    /// Whether a line holds its parts in their order, with something in every blank between them. Each part is
    /// taken where it first fits, so nothing is read twice.
    pub(crate) fn is_in(&self, line: &str) -> bool {
        let last = self.parts.len() - 1;
        let mut from = 0;
        for (index, part) in self.parts.iter().enumerate() {
            let fits = |at: usize| {
                (index > 0 || is_between_words(line, at))
                    && (index < last || is_between_words(line, at + part.len()))
            };
            let Some(at) = places(line, part, from).find(|at| fits(*at)) else {
                return false;
            };
            let end = at + part.len();
            // The next blank holds at least one letter.
            match line[end..].chars().next() {
                Some(letter) => from = end + letter.len_utf8(),
                None => return index == last,
            }
        }
        true
    }
}

/// Every place from there on where a part stands, also one that overlaps the place before.
fn places<'a>(line: &'a str, part: &'a str, from: usize) -> impl Iterator<Item = usize> + 'a {
    let mut next = Some(from);
    std::iter::from_fn(move || {
        let start = next?;
        let at = start + line.get(start..)?.find(part)?;
        next = line[at..].chars().next().map(|c| at + c.len_utf8());
        Some(at)
    })
}

/// Whether a word can begin or end here, for a sentence is never found inside a longer one.
fn is_between_words(line: &str, at: usize) -> bool {
    let is_word = |c: char| c.is_alphanumeric() || c == '_';
    let before = line[..at].chars().next_back().is_some_and(is_word);
    let after = line[at..].chars().next().is_some_and(is_word);
    !(before && after)
}

fn parts_of(words: &str) -> Vec<String> {
    let mut parts = vec![String::new()];
    let mut rest = words;
    while let Some(letter) = rest.chars().next() {
        if let Some(after) = after_blank(rest) {
            parts.push(String::new());
            rest = after;
        } else {
            if let Some(part) = parts.last_mut() {
                part.push(letter);
            }
            rest = &rest[letter.len_utf8()..];
        }
    }
    parts
}

/// What follows a blank such as `[source file]`, or `None` when none begins here.
fn after_blank(text: &str) -> Option<&str> {
    let (inside, after) = text.strip_prefix('[')?.split_once(']')?;
    inside
        .split(' ')
        .all(|word| !word.is_empty() && word.bytes().all(|b| b.is_ascii_lowercase()))
        .then_some(after)
}
