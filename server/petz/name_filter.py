"""Name check for pets shared through rehoming (server/petz/rehoming.py).

A pet keeps its name when another player adopts it, so the name one player typed is shown to
strangers. NameFilter.blocked(text) says whether a name contains a word of the blocked lists in
name_filter_words.py. web/petz/browser-rehoming-name-filter.js is the same check for the browser, given
the same rules by the server (rules()); tests run both over the same samples. The server's answer is
the one that counts.

How a name is read (one pass per reading of the look-alike characters, at most two):
- Letters: A-Z in either case; an accented letter is its base letter ("letters", after bytes 0x80-0x9f
  are read as Windows-1252, the pet file's text encoding); a digit or symbol that stands for a letter
  ("symbols": sh1t, @ss) is that letter, and where it stands for two ("1": i or l) each is tried.
  Everything else separates words.
- A word of the "anywhere" list is blocked wherever it appears inside one word of the name (glued to
  other words too), with any letter repeated ("fuuuck").
- A word of the "word" list is blocked only as a whole word, also with -s or -es, and with a letter
  typed three or more times for one ("asssss"). A whole word is what stands between separators; a
  look-alike digit or symbol also ends one ("ass2").
- Words typed in pieces ("s h i t", "f.u.c.k", "fu ck") are read together: any run of neighbouring
  words that is exactly a blocked word is blocked. "Bass Hit" is not: its pieces do not make one.
- A word of the "allowed" list (also with -s) protects what it contains, as a whole word or as
  neighbouring words read together: "Shitake", "Pussycat", "Pussy Cat", "Moby Dick".
- A name longer than maxLength (64, the longest pet name the game writes) is blocked unread.
  Companion file stems use the same word rules up to the longer Local Files limit.

The check reads at most 64 characters per pet name or 100 per companion file stem.
Every step is a dictionary lookup or a comparison of letter runs.

The deployment's two files (PETZ_REHOMING_BLOCKED_WORDS_FILE, PETZ_REHOMING_ALLOWED_WORDS_FILE): UTF-8, one
word per line, "#" starts a comment. A blocked word is a whole word; written *word* it is blocked
anywhere. `python -m server.petz.name_filter` lists the stored pets the check hides.
"""
from __future__ import annotations

from pathlib import Path

from server.petz.name_filter_words import RULES

MAX_FILE_BYTES = 65536
MAX_FILE_WORDS = 2000
WORD_LENGTH = (2, 32)
MAX_FILE_STEM = 100


def _runs(text):
    """[letter, count, start] for each run of one letter."""
    runs = []
    for index, letter in enumerate(text):
        if runs and runs[-1][0] == letter:
            runs[-1][1] += 1
        else:
            runs.append([letter, 1, index])
    return runs


class NameFilter:
    def __init__(self, rules):
        self._rules = rules
        self.max_length = rules['maxLength']
        self._cp1252, self._letters, self._symbols = rules['cp1252'], rules['letters'], rules['symbols']
        self._variants = max(len(value) for value in self._symbols.values())
        self._allowed = {word + ending for word in rules['allowed'] for ending in ('', 's')}
        self._longest = max(map(len, self._allowed), default=0)
        # Whole words by their letters without repeats, each with the repeats it needs; strong (an "anywhere"
        # word) accepts any longer repeat. _starts: every beginning of those keys and of the allowed words' keys.
        self._whole, self._anywhere, self._starts, repeat = {}, {}, set(), 3
        for word in rules['anywhere']:
            self._anywhere.setdefault(word[0], []).append([(letter, count) for letter, count, _ in _runs(word)])
        for word, strong in [(word, True) for word in rules['anywhere']] + [(word + ending, False) for word in rules['word'] for ending in ('', 's', 'es')] + [(word, None) for word in self._allowed]:
            runs = _runs(word)
            key = ''.join(run[0] for run in runs)
            self._starts.update(key[:size] for size in range(1, len(key) + 1))
            repeat = max(repeat, max(run[1] for run in runs))
            if strong is not None:
                self._whole.setdefault(key, []).append((tuple(run[1] for run in runs), strong))
        # A letter repeated this often reads the same however much longer the repeat is.
        self._repeat = repeat + 1

    def rules(self):
        """The rules in force, for the browser's copy of this check."""
        return self._rules

    def letters(self, text):
        """A word of the deployment's files as letters, or None when it has anything but letters."""
        out = []
        for character in text:
            letters, _, mapped, _ = self._read(character, 0)
            if not letters or mapped[0]:
                return None
            out += letters
        return ''.join(out) or None

    def _read(self, text, variant):
        """The letters of a name, whether a separator stands before each, whether each is a look-alike symbol, and
        whether any symbol has another reading."""
        letters, gap, mapped = [], [], []
        pending, more = True, False
        for character in text:
            code = ord(character)
            if 0x80 <= code <= 0x9f:
                character = self._cp1252[code - 0x80]
            symbol = False
            if 'A' <= character <= 'Z':
                out = chr(code + 32)
            elif 'a' <= character <= 'z':
                out = character
            elif character in self._letters:
                out = self._letters[character]
            elif character in self._symbols:
                choices = self._symbols[character]
                out, symbol, more = choices[min(variant, len(choices) - 1)], True, more or len(choices) > 1
            else:
                pending = True
                continue
            for letter in out:
                letters.append(letter)
                gap.append(pending)
                mapped.append(symbol)
                pending = False
        return letters, gap, mapped, more

    def _blocked(self, letters, gap, mapped):
        size, text = len(letters), ''.join(letters)
        allowed, found = [], []
        # Whole words and neighbouring words read together: every stretch from a word start to a word end, for as
        # long as its letters (repeats aside) still begin a listed word.
        for start in range(size):
            if start and not gap[start] and not mapped[start - 1]:
                continue
            key, counts, settled = '', [], False
            for end in range(start + 1, size + 1):
                if counts and letters[end - 1] == letters[end - 2]:
                    counts[-1] += 1
                else:
                    key += letters[end - 1]
                    if key not in self._starts:
                        break
                    counts.append(1)
                    settled = False
                if end < size and not gap[end] and not mapped[end] or settled:
                    continue
                settled = counts[-1] >= self._repeat
                if end - start <= self._longest and text[start:end] in self._allowed:
                    allowed.append((start, end))
                elif any(all(have >= need if strong else have == need or have >= max(3, need) for have, need in zip(counts, needs))
                         for needs, strong in self._whole.get(key, ())):
                    found.append((start, end))
        # "Anywhere" words inside one word.
        start = 0
        while start < size:
            end = start + 1
            while end < size and not gap[end]:
                end += 1
            runs = _runs(text[start:end])
            for index, run in enumerate(runs):
                for word in self._anywhere.get(run[0], ()):
                    if len(word) > len(runs) - index or len(word) > 1 and runs[index + 1][0] != word[1][0]:
                        continue
                    if all(runs[index + k][0] == letter and runs[index + k][1] >= count for k, (letter, count) in enumerate(word)):
                        last = runs[index + len(word) - 1]
                        found.append((start + run[2], start + last[2] + last[1]))
            start = end
        return any(not any(low <= start and end <= high for low, high in allowed) for start, end in found)

    def blocked(self, text, *, file_stem=False):
        if not isinstance(text, str):
            raise TypeError('Expected a name')
        if len(text) > (MAX_FILE_STEM if file_stem else self.max_length):
            return True
        for variant in range(self._variants):
            letters, gap, mapped, more = self._read(text, variant)
            if self._blocked(letters, gap, mapped):
                return True
            if not more:
                break
        return False


def _file_words(path, label, reader, marks=False):
    """The words of one of the deployment's files as (letters, anywhere) rows. Errors name the line, never the word."""
    path = Path(path)
    if not path.is_file():
        raise ValueError(f'{label}: {path} is not a file')
    if path.stat().st_size > MAX_FILE_BYTES:
        raise ValueError(f'{label}: the file is larger than {MAX_FILE_BYTES} bytes')
    try:
        lines = path.read_text(encoding='utf-8-sig').splitlines()
    except UnicodeDecodeError as error:
        raise ValueError(f'{label}: the file is not UTF-8 text') from error
    rows = []
    for number, line in enumerate(lines, 1):
        word = line.partition('#')[0].strip()
        if not word:
            continue
        anywhere = marks and len(word) > 2 and word.startswith('*') and word.endswith('*')
        letters = reader.letters(word[1:-1] if anywhere else word)
        if letters is None or not WORD_LENGTH[0] <= len(letters) <= WORD_LENGTH[1]:
            raise ValueError(f'{label} line {number}: expected one word of {WORD_LENGTH[0]} to {WORD_LENGTH[1]} letters'
                             + (', or *word* to block it anywhere' if marks else ''))
        rows.append((letters, anywhere))
    if len(rows) > MAX_FILE_WORDS:
        raise ValueError(f'{label}: more than {MAX_FILE_WORDS} words')
    return rows


def load_name_filter(blocked_words=None, allowed_words=None):
    """The built-in rules with the deployment's extra blocked and allowed words (paths or None)."""
    rules = {key: list(value) if isinstance(value, list) else value for key, value in RULES.items()}
    reader = NameFilter(rules)
    def extend(key, words):
        rules[key] = list(dict.fromkeys(rules[key] + words))
    if blocked_words is not None:
        rows = _file_words(blocked_words, 'PETZ_REHOMING_BLOCKED_WORDS_FILE', reader, marks=True)
        extend('anywhere', [word for word, anywhere in rows if anywhere])
        extend('word', [word for word, anywhere in rows if not anywhere])
    if allowed_words is not None:
        extend('allowed', [word for word, _ in _file_words(allowed_words, 'PETZ_REHOMING_ALLOWED_WORDS_FILE', reader)])
    return NameFilter(rules)


def main():
    """List the stored pets the name check hides (their files stay until they are deleted on the server)."""
    from server.petz.pet_file import read_pet, shared_texts
    from server.petz.rehoming import ID, blocked_file_names, load_rehoming_config, read_companion_manifest
    config = load_rehoming_config()
    names = load_name_filter(config.blocked_words, config.allowed_words)
    hidden = 0
    for folder in ('available', 'claimed'):
        directory = config.directory / folder
        for path in sorted(directory.glob('*.pet')) if directory.is_dir() else ():
            try:
                data = path.read_bytes()
                texts = shared_texts(data, read_pet(data))
                pet_id = path.name.partition('.')[0]
                files = config.directory / 'files' / pet_id
                rows = read_companion_manifest(files) if ID.fullmatch(pet_id) and files.exists() else []
            except (OSError, ValueError, RecursionError) as error:
                print(f'{path}: not read ({error})')
                continue
            failed = [text for text in texts if names.blocked(text)]
            failed.extend(blocked_file_names(rows, names))
            if failed:
                hidden += 1
                print(f'{path}\n  pet name: {texts[0]!r}\n  fails the check: ' + ', '.join(repr(text) for text in dict.fromkeys(failed)))
    print(f'{hidden} stored pet(s) hidden by the name check in {config.directory}.'
          ' Delete a file to remove the pet; add a word to PETZ_REHOMING_ALLOWED_WORDS_FILE and restart to list it again.')


if __name__ == '__main__':
    main()
