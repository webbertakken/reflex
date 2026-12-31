use std::collections::BTreeMap;

use crate::vocabulary::Vocabulary;

/// The system that this runs on, as Reflex calls it.
const fn system() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    }
}

/// The number of a Linux core alone, for behind it stands who built it.
fn number_of(release: &str) -> Option<String> {
    let numbers: Vec<&str> = release
        .split(|c: char| !c.is_ascii_digit() && c != '.')
        .next()?
        .split('.')
        .take_while(|number| !number.is_empty())
        .take(3)
        .collect();
    (!numbers.is_empty()).then(|| numbers.join("."))
}

/// What an error ran on, when the vocabulary has it. Only Linux tells its version without another library.
pub(crate) fn runs_on(vocabulary: &Vocabulary) -> BTreeMap<&'static str, Option<String>> {
    let system = system();
    if !vocabulary.has_platform(system) {
        return BTreeMap::new();
    }
    let version = std::fs::read_to_string("/proc/sys/kernel/osrelease")
        .ok()
        .and_then(|release| number_of(&release));
    BTreeMap::from([(system, version)])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_number_of_a_core_leaves_out_who_built_it() {
        assert_eq!(number_of("6.8.0-45-generic\n").as_deref(), Some("6.8.0"));
        assert_eq!(
            number_of("5.15.153.1-microsoft").as_deref(),
            Some("5.15.153")
        );
        assert_eq!(number_of("6.12-annas-pc").as_deref(), Some("6.12"));
        assert_eq!(number_of("annas-pc"), None);
    }

    #[test]
    fn a_platform_that_is_not_listed_is_not_told() {
        let of = |json| runs_on(&Vocabulary::from_json(json).unwrap());
        assert!(of(r#"{"steps":["run"]}"#).is_empty());
        let all = of(r#"{"steps":["run"],"platforms":["linux","macos","windows"]}"#);
        assert_eq!(all.len(), 1);
    }
}
