# Can a repository be counted for good, and stay anonymous?

Read and measured on 25 and 26 December 2026. This is an engineer's reading, not legal advice.

## What the EU's test says

[EDPB Guidelines 02/2026 on Anonymisation](https://www.edpb.europa.eu/system/files/2026-09/edpb_guidelines_202602_anonymisation_v1_en_0.pdf),
version 1.0 for public consultation, adopted on 7 July 2026.

- Data that meets three criteria may be regarded as anonymous (paragraph 52).
  - No Record Isolation: no unique combination of values that belongs to one individual (55).
  - No Linkage: no record that can be linked, with certainty or high likelihood, to the same individual elsewhere (60).
  - No Inference: nothing specific and meaningful about one individual can be concluded (67).
- Pseudonyms that can easily be reverse engineered are plainly not anonymous (50).
- Finding out that somebody is in a set at all can already tell something about them (79).
- A unique record can still be anonymous, when nobody can match it to anything they can get (99, example 24).
- The set is anonymous only when that holds for everybody in it (36).
- "Anonymous" may not be said of data that can still be traced (40).
- A repository is no person, but one that belongs to a single developer points at one, as a device does (25).

## What another EU rule says

[EDPB Guidelines 2/2023 on Article 5(3) of the ePrivacy Directive](https://www.edpb.europa.eu/system/files/documents/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf),
version 2.0, adopted on 7 October 2024.

- The consent rule covers all information on somebody's equipment, personal or not (paragraph 12).
- It protects companies as well (18).
- Software on somebody's equipment that calls an address on the network falls under it (33).
- Whether a rented build machine is such equipment is not said in so many words; a user may own or rent it (19).

## What Dutch law adds

[Telecommunicatiewet, article 11.7a](https://wetten.overheid.nl/BWBR0009950/), as in force since 15 August 2026,
read on 31 December 2026.

- Paragraph 1 is the consent rule.
- Paragraph 3 under b lifts it for learning about the quality or effectiveness of a delivered service of the
  information society, when that has no or little effect on privacy.
- It does not say whether a program that somebody installs is such a service.
- The EU's directive has no such exception, so another country need not have it.
- Terms in a README are no consent: [GDPR, article 7](https://gdpr-info.eu/art-7-gdpr/) wants the request to stand apart.

## Why a hash is not enough

- One core of an ordinary machine makes 2.2 million SHA-256 hashes of names a second.
- GitHub had 630 million repositories in 2025, 63 % of them public: all public names take about 3 minutes.
- A secret key only moves that power to whoever holds the key.

## What a shared number does

- A number from 1 to 16,384 is shared by about 24,000 public repositories on GitHub.
- "In use" is the share of places that somebody has taken. The higher it is, the less a hit says about any repository.
- The last column is what a suspicion of 10 % becomes for somebody who finds a repository's number in use.

| Repositories | Places | In use | Count off by | Onboarded, off by | Offboarded, off by | 10 % becomes |
| ------------ | ------ | ------ | ------------ | ----------------- | ------------------ | ------------ |
| 200          | 512    | 32 %   | 3.3 %        | 12, by 2          | 10, by 2           | 26 %         |
| 200          | 16,384 | 1 %    | 0.6 %        | 12, by 0          | 10, by 0           | 90 %         |
| 1,000        | 2,048  | 39 %   | 1.6 %        | 60, by 6          | 50, by 6           | 22 %         |
| 1,000        | 16,384 | 6 %    | 0.6 %        | 60, by 2          | 50, by 2           | 65 %         |
| 5,000        | 8,192  | 46 %   | 0.9 %        | 300, by 16        | 250, by 14         | 20 %         |
| 5,000        | 16,384 | 26 %   | 0.6 %        | 300, by 10        | 250, by 9          | 30 %         |
| 10,000       | 16,384 | 46 %   | 0.6 %        | 600, by 23        | 500, by 20         | 20 %         |
| 20,000       | 16,384 | 70 %   | 0.7 %        | 1,200, by 54      | 1,000, by 50       | 14 %         |

- Each row was simulated 1,500 times, with 6 % of the repositories joining and 5 % leaving in a month.
- A tally with too many places gives a small crowd away, which is why its places follow its crowd.
- The count follows from linear counting: `repositories = -places * ln(1 - used / places)`.
