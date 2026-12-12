"""Babyz's voice words in the converted form a prepared page carries (babyz/voice-recognition.md#the-words). The global
list and the toys' lists are read and parsed here as CustomDictionary::ConstructDictionary (VA 0x44b3dc) reads them, so
a page never sees their original text form."""

from pathlib import Path

from server.petz.assets import AssetError, PeFile
from tools.babyz.kitchen_closet import module_string
from tools.babyz.room_inventory import catalogue

LIBRARY = "Resource/BabyzRez.dll"
GLOBAL_LIST = "VOICEREC_GLOBAL"
# DownloadInfo::LoadAll lists the LoadInfo records of these folders' modules (VA 0x5df2a3).
TOY_FOLDERS = (("Resource/Toyz", "*.toy"), ("Resource/Clothes", "*.clo"))
# ConstructDictionary reads the list of a record whose flags hold this bit (VA 0x44b3dc).
HAS_LIST = 0x80
# WordConceptIndex2String (VA 0x44d069) names the concepts 0 to 165, each name after this prefix.
TAG_PREFIX = "eWordConceptIndex_"
CONCEPT_NAMES = (
    "generalSound", "myName", "otherName", "positiveFeedback", "negativeFeedback", "currentBookPage", "getAttention",
    "shhh", "shutUp", "apple", "egg", "circle", "oval", "square", "star", "triangle", "one", "two", "three", "four",
    "five", "letterA", "letterB", "letterC", "letterD", "letterE", "blue", "green", "pink", "red", "yellow", "userName",
    "grandma", "poop", "baby", "babble1", "babble2", "accident", "scare",
    *(f"futureInstinct{number:02}" for number in range(1, 50)),
    "ball", "teddyBear", "rattle", "pandaBear", "clownDoll", "dollName1", "dollName2", "rubberDucky", "blocks", "piano",
    "drum", "truck", "bird", "butterfly", "bunny", "book", "record", "toycar", "dogzPlush", "catzPlush", "milkBottle",
    "cracker", "cookie", "banana", "peas", "carrots", "oatmeal", "applesauce", "veggie",
    *(f"future{number:02}" for number in range(1, 50)))
TAGS = {(TAG_PREFIX + name).encode("ascii"): concept for concept, name in enumerate(CONCEPT_NAMES)}
# BabyTalkPhoneme2String (VA 0x44cef2) names the 22 syllables of baby talk.
SYLLABLES = ("ba", "bee", "boo", "da", "dee", "doo", "ga", "gee", "goo", "ka", "kee", "koo", "ma", "mee", "moo", "na",
             "nee", "no", "pa", "pee", "poo", "ta")
SYLLABLE_INDEXES = {name.encode("ascii"): index for index, name in enumerate(SYLLABLES)}
# The token reader copies a token into a buffer of 2048 bytes and the parser copies a recognized word into a field of
# 52, both without a bound (VA 0x44be3f, 0x44c04b). A token or word that would not fit is refused.
TOKEN_SIZE, WORD_SIZE = 2048, 52


def list_text(data: bytes) -> bytes:
    """A list as XMemory::XReallyLoadFromResource loads it in mode "rt": without its carriage returns and ended by a NUL
    (VA 0x47e17b)."""
    return data.replace(b"\r", b"") + b"\0"


def token(text: bytes, at: int) -> tuple[bytes, int] | None:
    """The token at `at` and where the next read starts, or None at the end (the reader at VA 0x44be3f). Spaces, tabs,
    commas and line ends come between tokens, and a semicolon starts a comment that runs to the line's end. A token in
    double quotes runs to its closing quote, a tab or a line end, any other token to a space, comma, tab or line end.
    A NUL ends the text. Past the text's NUL, where the original reads on, the port reads a NUL."""
    def byte(index: int) -> int:
        return text[index] if index < len(text) else 0

    comment = False
    while (c := byte(at)) != 0:
        if c == 10:
            comment = False
        elif c == 59:
            comment = True
        elif c not in (9, 32, 44) and not comment:
            break
        at += 1
    else:
        return None
    quoted = c == 34
    end = at + 1
    while (c := byte(end)) not in (0, 9, 10) and (quoted or c not in (32, 44)) and not (quoted and c == 34):
        end += 1
    found = text[at + quoted:end]
    if len(found) >= TOKEN_SIZE:
        raise AssetError(f"A voice list token of {len(found)} bytes is longer than the original reads")
    return found, end + quoted


def new_dictionary() -> dict:
    """ConstructDictionary starts with no concepts and both counters at 0."""
    return {"concepts": [], "word_id": 0, "talk_id": 0}


def parse_list(dictionary: dict, text: bytes) -> None:
    """ParseDictionaryConceptTokenFile (VA 0x44c04b) over one list's text, as list_text gives it. An entry is a concept
    tag, its baby-talk strings up to an empty token and its recognized words up to another. A token that is not a tag
    where a tag should stand ends the list, and a syllable that is not one of the 22 drops its entry and the rest of the
    list. An entry of a concept the dictionary already has is checked against the concept's entries: from the first of
    its baby-talk strings that the concept already has, no more are kept, and once one of its recognized words is the
    concept's, no more are kept and the entry is dropped. Each kept string takes the next number of its counter, also
    in an entry dropped later, so a dropped entry leaves a gap in the numbers."""
    read = token(text, 0)
    while read and read[0] in TAGS:
        concept, at = TAGS[read[0]], read[1]
        existing = next((row for row in dictionary["concepts"] if row["concept"] == concept), None)
        entry = {"talk": [], "words": []}
        known_talk = known_word = False
        while (read := token(text, at)) and read[0]:
            at = read[1]
            # strtok at spaces and double quotes (separators at VA 0x77cc94).
            parts = read[0].replace(b'"', b" ").split(b" ")
            syllables = [SYLLABLE_INDEXES.get(part) for part in parts if part]
            if None in syllables:
                return
            if existing and not known_talk:
                known_talk = any(old["syllables"] == syllables for row in existing["entries"] for old in row["talk"])
            if not known_talk:
                entry["talk"].append({"id": dictionary["talk_id"], "syllables": syllables})
                dictionary["talk_id"] += 1
        if read:
            at = read[1]
        while (read := token(text, at)) and read[0]:
            at = read[1]
            if existing and not known_word:
                known_word = any(old["text"] == read[0] for row in existing["entries"] for old in row["words"])
            if not known_word:
                if len(read[0]) >= WORD_SIZE:
                    raise AssetError(f"The voice word {read[0]!r} is longer than the original keeps")
                entry["words"].append({"id": dictionary["word_id"], "text": read[0]})
                dictionary["word_id"] += 1
        if existing is None:
            dictionary["concepts"].append({"concept": concept, "entries": [entry]})
        elif not known_word:
            existing["entries"].append(entry)
        read = token(text, read[1]) if read else None


def toy_lists(game_dir: Path) -> list[bytes]:
    """The toys' lists in the order ConstructDictionary reads them. SortAndCheckLists orders the list of downloaded
    toys by LoadInfo id, the highest first (qsort with the comparison at VA 0x5df6d3). Each record whose flags hold
    HAS_LIST names its module's art folder by string 1002, and the module's list is TXT/VOICEREC_<folder>. A module
    without that string or that list is skipped."""
    records = []
    for folder, pattern in TOY_FOLDERS:
        for path in sorted((game_dir / folder).glob(pattern)):
            records += [(record["id"], path) for record in catalogue(PeFile(path)) or () if record["flags"] & HAS_LIST]
    lists = []
    for _, path in sorted(records, key=lambda record: -record[0]):
        module = PeFile(path)
        if not any((r.kind, r.name) == ("6", str(1002 // 16 + 1)) for r in module.resources):
            continue
        # A resource's name is found without regard to case.
        name = f"VOICEREC_{module_string(module, 1002)}".upper()
        found = next((r.name for r in module.resources if r.kind == "TXT" and r.name.upper() == name), None)
        if found is not None and name != "VOICEREC_":
            lists.append(module.get("TXT", found))
    return lists


def build_dictionary(lists) -> dict:
    """The dictionary of the global list followed by the toys' lists."""
    dictionary = new_dictionary()
    for data in lists:
        parse_list(dictionary, list_text(data))
    return dictionary


def converted(dictionary: dict) -> dict:
    """The page's form: the syllables' names and each concept in the dictionary's order with its number, its name and
    its entries, each entry's baby-talk strings as [number, [syllable, ...]] and its recognized words as [number, text].
    The page takes the flat list of recognized words from concepts, entries and words in this order (babyz/
    voice-recognition.md#what-a-heard-word-does)."""
    return {"syllables": list(SYLLABLES),
            "concepts": [{"concept": row["concept"], "name": CONCEPT_NAMES[row["concept"]],
                          "entries": [{"talk": [[talk["id"], talk["syllables"]] for talk in entry["talk"]],
                                       "words": [[word["id"], word["text"].decode("latin-1")]
                                                 for word in entry["words"]]}
                                      for entry in row["entries"]]}
                         for row in dictionary["concepts"]]}


def voice_words(game_dir: Path) -> dict:
    """The converted words of an installation: TXT/VOICEREC_GLOBAL of BabyzRez.dll, then the toys' lists."""
    library = PeFile(game_dir / LIBRARY)
    return converted(build_dictionary([library.get("TXT", GLOBAL_LIST), *toy_lists(game_dir)]))
