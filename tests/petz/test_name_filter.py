"""The name check of shared pets (server/petz/name_filter.py): the rules file, the disguises it sees through, the
innocent names it lets pass, a deployment's own word files and its bounded cost.

tests/petz/fixtures/rehoming-name-samples.json holds the names; tests/petz/browser-rehoming-name-filter.test.mjs runs the
browser's copy of the check over the same names and compares the two."""
import json
from pathlib import Path
import tempfile
import time
import unicodedata
import unittest

from server.petz.name_filter import MAX_FILE_BYTES, MAX_FILE_WORDS, NameFilter, load_name_filter
from server.petz.name_filter_words import RULES

ROOT = Path(__file__).resolve().parents[2]
SAMPLES = json.loads((ROOT / 'tests' / 'petz' / 'fixtures' / 'rehoming-name-samples.json').read_text(encoding='ascii'))


class RulesTests(unittest.TestCase):
    rules = RULES

    def test_rules_are_the_seven_tables_and_plain_ascii_source(self):
        self.assertEqual(list(self.rules), ['maxLength', 'cp1252', 'letters', 'symbols', 'anywhere', 'word', 'allowed'])
        source = (ROOT / 'server' / 'petz' / 'name_filter_words.py').read_bytes()
        self.assertTrue(source.isascii())
        for notice in (b'Copyright (c) 2016 Titus Wormer', b'Copyright (c) 2025 Joseph Liu', b'cuss 2.2.0', b'obscenity 0.4.6'):
            self.assertIn(notice, source)

    def test_lists_are_plain_lowercase_words_listed_once(self):
        seen = set()
        for key in ('anywhere', 'word', 'allowed'):
            for word in self.rules[key]:
                self.assertTrue(word.isascii() and word.isalpha() and word.islower() and 2 <= len(word) <= 32, key)
                self.assertNotIn(word, seen, key)
                seen.add(word)
        self.assertEqual(self.rules['maxLength'], 64)  # server/petz/pet_file.py: the longest pet name

    def test_letter_table_is_the_base_letter_of_every_windows_1252_letter(self):
        special = {'\xc6': 'ae', '\xe6': 'ae', '\xd0': 'd', '\xf0': 'd', '\xd8': 'o', '\xf8': 'o', '\xde': 'th', '\xfe': 'th', '\xdf': 'ss',
                   'Œ': 'oe', 'œ': 'oe', 'ƒ': 'f', '\xaa': 'a', '\xba': 'o', '\xb5': 'u'}
        self.assertEqual(self.rules['cp1252'], ''.join(bytes([code]).decode('cp1252') if code not in (0x81, 0x8d, 0x8f, 0x90, 0x9d) else chr(code) for code in range(0x80, 0xa0)))
        expected = {}
        for character in [chr(code) for code in range(0xa0, 0x100)] + list(self.rules['cp1252']):
            base = unicodedata.normalize('NFD', character)[0]
            if character in special:
                expected[character] = special[character]
            elif base != character and base.isascii() and base.isalpha():
                expected[character] = base.lower()
        self.assertEqual(self.rules['letters'], expected)
        for symbol, letters in self.rules['symbols'].items():
            self.assertTrue(len(symbol) == 1 and not symbol.isalpha() and letters.isascii() and letters.islower() and 1 <= len(letters) <= 2, symbol)

    def test_every_allowed_word_would_be_blocked_without_the_allow_list(self):
        # An allowed word that no blocked word touches protects nothing and only widens the list. It protects the word
        # itself ("shitake") or the word written as two or three ("Pussy Cat", "Magna Cum Laude").
        bare = NameFilter(dict(self.rules, allowed=[]))
        for word in self.rules['allowed']:
            cuts = [(i, j) for i in range(len(word) + 1) for j in range(i, len(word) + 1)]
            self.assertTrue(any(bare.blocked(f'{word[:i]} {word[i:j]} {word[j:]}') for i, j in cuts), word)


class VerdictTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.names = load_name_filter()

    def test_no_false_positive_among_common_pet_names_and_breed_words(self):
        clean = SAMPLES['clean']
        self.assertGreaterEqual(len(clean), 800)
        self.assertEqual([name for name in clean if self.names.blocked(name)], [])
        # The classic innocent names are in the list.
        for name in ('Cassie', 'Shitake', 'Shiitake', 'Cockapoo', 'Pussycat', 'Scunthorpe', 'Dickens', 'Sussex', 'Maine Coon', 'Shi Tzu'):
            self.assertIn(name, clean)

    def test_the_games_own_names_and_breeds_pass(self):
        offered = set()
        for path in sorted((ROOT / 'web' / 'content' / 'pet-names' / 'en').glob('*.json')):
            data = json.loads(path.read_text(encoding='utf-8'))
            offered.update(data.get('names', []))
            offered.add(data['breed'])
        self.assertGreater(len(offered), 300)
        self.assertEqual([name for name in offered if self.names.blocked(name)], [])

    def test_the_breed_tools_names_pass(self):
        # Tools > Breed names each kid from this list (web/petz/browser-pet-names.js), and a kid may be given to
        # another player.
        names = json.loads((ROOT / 'web' / 'content' / 'pet-names' / 'kids-en.json').read_text(encoding='ascii'))
        self.assertEqual(len(names), 5000)
        self.assertEqual([name for name in names if self.names.blocked(name)], [])

    def test_blocked_words_are_seen_through_their_disguises(self):
        blocked = SAMPLES['blocked']
        self.assertGreaterEqual(len(blocked), 200)
        self.assertEqual([name for name in blocked if not self.names.blocked(name)], [])

    def test_each_disguise(self):
        blocked = self.names.blocked
        for label, name in (('case', 'sHiT'), ('digit', 'sh1t'), ('symbol', '@ss'), ('digit read as l', 'c1it'), ('repeat', 'fuuuuck'),
                            ('doubled letter', 'shiit'), ('spaces', 's h i t'), ('dots', 'f.u.c.k'), ('pieces', 'fu ck'), ('accent', 'sh\xeft'),
                            ('Windows-1252 byte', '\x8ahit'), ('sharp s', 'a\xdf'), ('glued', 'fluffyshitface'), ('digit after', 'ass2'),
                            ('digit before', '2ass'), ('plural', 'asses'), ('long repeat of a whole word', 'asssssss'), ('phrase', 'Big Dick')):
            self.assertTrue(blocked(name), label)

    def test_what_is_not_blocked_and_why(self):
        blocked = self.names.blocked
        # A whole-word term inside another word; pieces that do not make a blocked word; a doubled letter in a whole-word term.
        for name in ('Bassett', 'Cocker', 'Titan', 'Bass Hit', 'Shi Tzu', 'Miss Hit', 'Anna L', 'Woop', 'ba55', 'Cl4ss', ''):
            self.assertFalse(blocked(name), name)
        # An allowed word protects only what it contains.
        self.assertFalse(blocked('Pussy Cat'))
        self.assertFalse(blocked('Shitakes'))
        self.assertTrue(blocked('Pussy'))
        self.assertTrue(blocked('Shitakeshit'))
        self.assertTrue(blocked('Moby Dick Dick'))
        # Decisions: the bare word is blocked although it is also a given name; mild words are not on the lists.
        self.assertTrue(blocked('Dick'))
        for name in ('Butt', 'Poop', 'Fart', 'Damn', 'Hell', 'Crap', 'Negro', 'Coon', 'Gypsy'):
            self.assertFalse(blocked(name), name)

    def test_a_name_longer_than_a_pet_name_is_blocked_unread(self):
        self.assertFalse(self.names.blocked('a' * 64))
        self.assertTrue(self.names.blocked('a' * 65))
        with self.assertRaises(TypeError):
            self.names.blocked(b'Biscuit')

    def test_cost_is_bounded_for_crafted_names(self):
        # The slowest shapes: every character a word edge, one endless repeat, the beginnings of listed words everywhere.
        crafted = ['1' * 64, '@$' * 32, 'a ' * 32, 's h i t ' * 8, '5h1t' * 16, '\xdf' * 64, 'ab' * 32, 'a55' * 21, 't1' * 32, '!' * 64, 'f u c ' * 10]
        for name in crafted:
            started = time.perf_counter()
            self.names.blocked(name)
            self.assertLess(time.perf_counter() - started, 0.25, ascii(name))


class OwnerFileTests(unittest.TestCase):
    def files(self, blocked=None, allowed=None):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        paths = []
        for name, text in (('blocked.txt', blocked), ('allowed.txt', allowed)):
            if text is None:
                paths.append(None)
            else:
                (folder / name).write_text(text, encoding='utf-8')
                paths.append(folder / name)
        return paths

    def test_extra_blocked_and_allowed_words(self):
        names = load_name_filter(*self.files('# the owner\'s words\n\nZorp   # a whole word\n*Blarg*\nfl\xfcrb\n', 'dick\nSexy # allowed here\n'))
        for name in ('Zorp', 'z0rp', 'Z O R P', 'Zorps', 'Blarg', 'megablargx', 'Flurb', 'fl\xfcrb'):
            self.assertTrue(names.blocked(name), name)
        for name in ('Zorpy', 'Dick', 'Sexy', 'Sexy Dick', 'Biscuit'):
            self.assertFalse(names.blocked(name), name)
        # An allowed word frees that word only: what merely contains it stays blocked, and the built-in lists stay in force.
        for name in ('Dickhead', 'Dickface', 'Sex', 'Shit'):
            self.assertTrue(names.blocked(name), name)
        rules = names.rules()
        self.assertNotIn('zorp', RULES['word'])  # the built-in lists themselves are not changed
        self.assertIn('zorp', rules['word'])
        self.assertIn('blarg', rules['anywhere'])
        self.assertIn('flurb', rules['word'])
        self.assertIn('sexy', rules['allowed'])
        self.assertEqual(set(rules), {'maxLength', 'cp1252', 'letters', 'symbols', 'anywhere', 'word', 'allowed'})

    def test_no_files_gives_the_built_in_rules(self):
        self.assertEqual(load_name_filter().rules(), RULES)

    def test_malformed_files_stop_the_start_and_name_the_line_not_the_word(self):
        for text, expected in (('good\ntw0 words\n', 'line 2'), ('x\n', 'line 1'), ('two words\n', 'line 1'), ('*ab\n', 'line 1'), ('sh1t\n', 'line 1'),
                               ('a' * 33 + '\n', 'line 1'), ('word\n' * (MAX_FILE_WORDS + 1), 'more than'), ('#' * (MAX_FILE_BYTES + 1), 'larger than')):
            with self.subTest(expected=expected, size=len(text)), self.assertRaises(ValueError) as caught:
                load_name_filter(*self.files(text))
            self.assertIn(expected, str(caught.exception))
            for word in ('tw0', 'two words', 'sh1t'):
                self.assertNotIn(word, str(caught.exception))
        with self.assertRaises(ValueError) as caught:
            load_name_filter(allowed_words=Path(tempfile.gettempdir()) / 'no-such-name-filter-file.txt')
        self.assertIn('PETZ_REHOMING_ALLOWED_WORDS_FILE', str(caught.exception))
        blocked, _ = self.files('placeholder')
        blocked.write_bytes(b'\xff\xfe\xfa')
        with self.assertRaises(ValueError):
            load_name_filter(blocked)


if __name__ == '__main__':
    unittest.main()
