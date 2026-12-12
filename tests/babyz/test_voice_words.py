"""Babyz's voice words from authored lists in their original text form: the token reader, the two-list parser with its
duplicate rules and numbers, the toys' lists in the order the game reads them, and the converted form a prepared page
carries (tools/babyz/voice_words.py, babyz/voice-recognition.md#the-words)."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import AssetError
from tests.babyz.test_kitchen_scene import string_block
from tests.babyz.test_room_inventory import catalogue
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.voice_words import (CONCEPT_NAMES, SYLLABLES, build_dictionary, converted, list_text, new_dictionary,
                                     parse_list, token, toy_lists, voice_words)


def tokens(data: bytes) -> list[bytes]:
    text, found = list_text(data), []
    read = token(text, 0)
    while read:
        found.append(read[0])
        read = token(text, read[1])
    return found


def flat(dictionary: dict) -> list[tuple[str, int, bytes]]:
    """The recognized words in the order the game hands them to the engine: concept, entry, word."""
    return [(CONCEPT_NAMES[row["concept"]], word["id"], word["text"])
            for row in dictionary["concepts"] for entry in row["entries"] for word in entry["words"]]


def talk(dictionary: dict) -> list[tuple[str, int, list[str]]]:
    return [(CONCEPT_NAMES[row["concept"]], spoken["id"], [SYLLABLES[index] for index in spoken["syllables"]])
            for row in dictionary["concepts"] for entry in row["entries"] for spoken in entry["talk"]]


def parsed(*lists: bytes) -> dict:
    dictionary = new_dictionary()
    for data in lists:
        parse_list(dictionary, list_text(data))
    return dictionary


class TokenTests(unittest.TestCase):
    def test_separators_comments_quotes_and_carriage_returns(self):
        data = (b'; a comment, "not a token"\r\n  eWordConceptIndex_ball,\t"ba ba" "" \r\nbare"quote x;y\n'
                b'"tab\tend" "line\nend\n"a\rb"')
        # A bare token keeps a quote and a semicolon. A quoted one ends at a tab or a line end, and the next read
        # starts after it. The carriage return inside the last token is dropped with the others.
        self.assertEqual(tokens(data), [b"eWordConceptIndex_ball", b"ba ba", b"", b'bare"quote', b"x;y", b"tab",
                                        b'end"', b"line", b"end", b"ab"])

    def test_a_quote_left_open_runs_to_the_end_of_the_text(self):
        self.assertEqual(tokens(b'"open'), [b"open"])
        self.assertEqual(tokens(b" ;only a comment\n\t,"), [])

    def test_a_token_longer_than_the_original_buffer_is_refused(self):
        self.assertEqual(tokens(b"x" * 2047), [b"x" * 2047])
        with self.assertRaisesRegex(AssetError, "2048 bytes"):
            tokens(b"x" * 2048)


class ParserTests(unittest.TestCase):
    def test_entries_duplicates_and_the_gaps_they_leave_in_the_numbers(self):
        dictionary = parsed(b"""; authored global list
eWordConceptIndex_userName "ma ma" "" "mama" "ma ma" ""
eWordConceptIndex_poop "poo poo" "" "poo poo" ""
; userName again: "ma ma" is the concept's, so "pa" is not kept either, and "mama" drops the entry after "dada"
eWordConceptIndex_userName "da da" "ma ma" "pa" "" "dada" "mama" "papa" ""
eWordConceptIndex_ball "ba" "" "ball" "ba" ""
eWordConceptIndex_userName "ga ga" "" "gaga" ""
; a new concept is not checked: both "shh" are kept
eWordConceptIndex_shhh "" "shh" "shh" ""
""")
        self.assertEqual([CONCEPT_NAMES[row["concept"]] for row in dictionary["concepts"]],
                         ["userName", "poop", "ball", "shhh"])
        # "da da" took baby-talk number 2 and "dada" word number 3 before their entry was dropped.
        self.assertEqual(talk(dictionary), [("userName", 0, ["ma", "ma"]), ("userName", 4, ["ga", "ga"]),
                                            ("poop", 1, ["poo", "poo"]), ("ball", 3, ["ba"])])
        self.assertEqual((dictionary["talk_id"], dictionary["word_id"]), (5, 9))
        # The userName entry read after poop and ball joins the concept's first entry in the flat list, so places 2
        # and 3 hold the words numbered 6 and 2.
        self.assertEqual(flat(dictionary), [("userName", 0, b"mama"), ("userName", 1, b"ma ma"),
                                            ("userName", 6, b"gaga"), ("poop", 2, b"poo poo"), ("ball", 4, b"ball"),
                                            ("ball", 5, b"ba"), ("shhh", 7, b"shh"), ("shhh", 8, b"shh")])

    def test_an_unknown_tag_ends_the_list_and_the_next_list_goes_on(self):
        dictionary = parsed(b'eWordConceptIndex_drum "da" "" "drum" ""\n'
                            b'drum "da" "" "tom" ""\n'
                            b'eWordConceptIndex_piano "pa no" "" "piano" ""\n',
                            b'eWordConceptIndex_piano "pa no" "" "piano" ""\n')
        self.assertEqual(flat(dictionary), [("drum", 0, b"drum"), ("piano", 1, b"piano")])
        # A tag is compared whole and with its case: a concept's name alone, or in another case, is no tag.
        self.assertEqual(flat(parsed(b'eWordConceptIndex_Drum "da" "" "drum" ""')), [])

    def test_an_unknown_syllable_drops_its_entry_and_the_rest_of_the_list(self):
        dictionary = parsed(b'eWordConceptIndex_drum "da" "ba bu" "" "drum" ""\n'
                            b'eWordConceptIndex_piano "pa no" "" "piano" ""\n',
                            b'eWordConceptIndex_rattle "ra" "" "rattle" ""\n'
                            b'eWordConceptIndex_ball "ba" "" "ball" ""\n')
        # "da" kept number 0 before "bu" ended the first list. The second list ends at "ra" too.
        self.assertEqual((dictionary["concepts"], dictionary["talk_id"], dictionary["word_id"]), ([], 1, 0))
        dictionary = parsed(b'eWordConceptIndex_drum "da" "" "drum" ""\n', b'eWordConceptIndex_ball "ba" "" "ball" ""')
        self.assertEqual(talk(dictionary), [("drum", 0, ["da"]), ("ball", 1, ["ba"])])

    def test_syllables_are_split_at_spaces_and_quotes_and_an_entry_may_end_with_the_text(self):
        dictionary = parsed(b'eWordConceptIndex_drum  "  doo  da " doo"da "" "drum"')
        self.assertEqual(talk(dictionary), [("drum", 0, ["doo", "da"]), ("drum", 1, ["doo", "da"])])
        self.assertEqual(flat(dictionary), [("drum", 0, b"drum")])

    def test_a_kept_word_longer_than_the_original_field_is_refused(self):
        self.assertEqual(flat(parsed(b'eWordConceptIndex_drum "" "' + b"w" * 51 + b'" ""')), [("drum", 0, b"w" * 51)])
        with self.assertRaisesRegex(AssetError, "longer than the original keeps"):
            parsed(b'eWordConceptIndex_drum "" "' + b"w" * 52 + b'" ""')
        # A word that is not kept is not copied.
        dictionary = parsed(b'eWordConceptIndex_drum "" "drum" ""', b'eWordConceptIndex_drum "" "drum" "' + b"w" * 52 +
                            b'" ""')
        self.assertEqual(flat(dictionary), [("drum", 0, b"drum")])


class InstallationTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for folder in ("Resource/Toyz", "Resource/Clothes"):
            (self.root / folder).mkdir(parents=True)

    def module(self, path: str, records: list[tuple[str, int, int]], art: str | None, words: bytes | None) -> None:
        resources = {(10, 1003): catalogue(*records)}
        if art is not None:
            resources[6, 63] = string_block(art)
        if words is not None:
            resources["TXT", f"VOICEREC_{art}".upper()] = words
        (self.root / path).write_bytes(resource_pe(resources)[0])

    def test_lists_are_read_by_record_number_from_the_highest_for_records_that_have_one(self):
        self.module("Resource/Toyz/A.toy", [("Sprite_A", 10001, 0x83)], "A_X1",
                    b'eWordConceptIndex_ball "ba" "" "a" ""')
        # Only the record with the flag reads the list, once.
        self.module("Resource/Toyz/B.toy", [("Sprite_B", 10005, 0x83), ("Sprite_B2", 10006, 0x1)], "B_X1",
                    b'eWordConceptIndex_drum "da" "" "b" ""')
        self.module("Resource/Toyz/C.toy", [("Sprite_C", 10003, 0x3)], "C_X1", b'eWordConceptIndex_piano "" "c" ""')
        self.module("Resource/Toyz/D.toy", [("Sprite_D", 10007, 0x80)], "D_X1", None)
        self.module("Resource/Toyz/F.toy", [("Sprite_F", 10008, 0x80)], None, None)
        self.module("Resource/Clothes/E.clo", [("Sprite_E", 10004, 0x80)], "e_x1", b'eWordConceptIndex_book "" "e" ""')
        self.assertEqual(toy_lists(self.root), [b'eWordConceptIndex_drum "da" "" "b" ""',
                                                b'eWordConceptIndex_book "" "e" ""',
                                                b'eWordConceptIndex_ball "ba" "" "a" ""'])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "VOICEREC_GLOBAL"): b'eWordConceptIndex_userName\r\n"ma ma" ""\r\n"mama" "ma ma" ""\r\n'})[0])
        self.assertEqual(voice_words(self.root), {
            "syllables": list(SYLLABLES),
            "concepts": [{"concept": 31, "name": "userName", "entries": [{"talk": [[0, [12, 12]]],
                                                                         "words": [[0, "mama"], [1, "ma ma"]]}]},
                         {"concept": 98, "name": "drum", "entries": [{"talk": [[1, [3]]], "words": [[2, "b"]]}]},
                         {"concept": 103, "name": "book", "entries": [{"talk": [], "words": [[3, "e"]]}]},
                         {"concept": 88, "name": "ball", "entries": [{"talk": [[2, [0]]], "words": [[4, "a"]]}]}]})

    def test_the_concepts_and_syllables_the_converted_form_names(self):
        self.assertEqual(len(CONCEPT_NAMES), 166)
        self.assertEqual((CONCEPT_NAMES[31], CONCEPT_NAMES[39], CONCEPT_NAMES[87], CONCEPT_NAMES[88],
                          CONCEPT_NAMES[116], CONCEPT_NAMES[117], CONCEPT_NAMES[165]),
                         ("userName", "futureInstinct01", "futureInstinct49", "ball", "veggie", "future01", "future49"))
        self.assertEqual(converted(build_dictionary([b'eWordConceptIndex_ta "" "x" ""'])),
                         {"syllables": list(SYLLABLES), "concepts": []})


if __name__ == "__main__":
    unittest.main()
