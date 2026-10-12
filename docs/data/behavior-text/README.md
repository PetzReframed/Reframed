# Searchable workbook export

Source: `reference-1iAxztX.xlsx`
SHA-256: `5d03d939275b3aaf074bde23ca4e3efeef0c23b6b11bb8f0a162b072e14d6df8`

One TSV record per populated cell; original A1 coordinates are retained.
Shared/inline strings are resolved. Numeric values retain their original serialized text;
styles and date/number display formatting are not applied. Formula text and cached values
are separate; formulas are never evaluated. Tabs/newlines/quotes in values use TSV quoting.
Formatting-only cells are omitted. Sheet order and visibility are listed below.

| Worksheet | Cell records | Visibility | Text |
|---|---:|---|---|
| Plan stuff | 395 | visible | [01-plan-stuff.tsv](01-plan-stuff.tsv) |
| toyz adjectives | 7298 | visible | [02-toyz-adjectives.tsv](02-toyz-adjectives.tsv) |
| behavior trait strings | 57 | visible | [03-behavior-trait-strings.tsv](03-behavior-trait-strings.tsv) |
| emotions | 105 | visible | [04-emotions.tsv](04-emotions.tsv) |
| state machine states (p2) | 484 | visible | [05-state-machine-states-p2.tsv](05-state-machine-states-p2.tsv) |
| state machine states (p3) | 739 | visible | [06-state-machine-states-p3.tsv](06-state-machine-states-p3.tsv) |
| state machine states (p4) | 667 | visible | [07-state-machine-states-p4.tsv](07-state-machine-states-p4.tsv) |
| state machine states (p5) | 659 | visible | [08-state-machine-states-p5.tsv](08-state-machine-states-p5.tsv) |

Cell types: `s` shared string, `inlineStr` inline string, `n` number,
`b` boolean, `e` error, `str` cached formula string, `d` ISO date.

