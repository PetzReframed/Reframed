"""Compare what a used toy does with a supplied Babyz installation (babyz/toys.md#what-a-used-toy-does).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_toy_used`. The cases compare the bytes
of `Babyz.exe` and of the toy modules at the addresses the pages cite, and the groups of the filmstrips that a use
shows, so a different build fails instead of passing silently. Nothing is written to the installation.
"""
import hashlib
import os
from pathlib import Path
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.nursery_browser import USED_GROUPS, filmstrip_group
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_inventory import catalogue, sound_paths

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
EXE_HASH = "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690"
# Babyz.exe's routines, each from its address to the next one's, by virtual address at its image base 0x400000.
EXE_ROUTINES = (
    # CharacterSprite::AttachSprite: the toy's SetGrabbing with the baby (slot +0x290), its speed at 0, and at the end
    # Oberon::MoveAlpoToHost with the baby's Host part, at 0x3b50 of the baby, as the toy's new host.
    (0x5d7cea, 0x5d8114, "3dc12f627cc81a2fd9a8d7c7f780d277c249682546ee9050af6a026db340b328"),
    # AlpoSprite::SetUsed: a filmstrip that names UsedA pushes UsedA and RestingA with no frame to come and plays
    # foley type 1. Otherwise a host that is no Area pushes DroppedA and RestingA, when the filmstrip names DroppedA
    # and no frame is to come, and plays foley type 1. A host that is an Area clears the toy's holder and plays foley
    # type 1 at a speed of 30.0 or more.
    (0x642f7b, 0x6431db, "f08f72d25a406503753ea44fb5178af217b5f9920d9241933484924a29ad74da"),
)
# Sprite_Chew::SetUsed is shared by the Rubber Ducky and Stuffed Man. When no frame is left it pushes UsedA
# (0x7b1ea4) if the strip names it, then plays foley type 5 (slot +0x384) either way.
CHEW_SET_USED = (0x69749c, "558bec83ec0c894df48b45f48b88b44400008b51188955fc8b45fc8b4dfc8b909000000033c03b91980000000f"
                           "9ec025ff00000085c0744a8b4df48b91b44400008955f868a41e7b008b4df8e8863be1ff0fbfc085c07c186a00"
                           "68a41e7b008b4df8e8703be1ff508b4df8e88b3de1ff6aff6a058b4df48b118b4df4ff92840300008be55dc204"
                           "00")
# Sprite_Brus::SetUsed, the Blue Brush's: only SetGrabbing with no holder and the user (slot +0x290).
BRUS_SET_USED = (0x6970cb, "558bec51894dfc8b4508506a008b4dfc8b118b4dfcff92900200008be55dc20400")
EXE_STRINGS = {0x7b1ea4: b"UsedA\0", 0x7a4418: b"UsedA\0", 0x7a4420: b"UsedA\0", 0x7a4428: b"RestingA\0",
               0x7a4434: b"DroppedA\0"}
# A plush's own SetUsed, by its address in the module, with the hash of its 0x70 bytes: with no frame to come it
# pushes the group that the table at 0x1000811c names for (rand() >> 2) % 3, and it plays foley type 1 either way.
PLUSH_SET_USED = {"Dogz Plush": (0x100015c0, "0be6f65048d0b07a8ff5d9adca9d26ea8c0aced061036f7bd6cc90c3a215e65e",
                                 "5174dbad41efc5a073fdadfa5b0ba94894e0defaac36b45105b19672d71b00db"),
                  "Catz Plush": (0x100015d0, "6005cf225df4a685576918b25f1142a84d22e2aa6d404d4fede70332bbf23ae6",
                                 "da2a1ac249ccef098a132a3a3085fc3dbcf0e4c63f48e5c68d02fcd68901f04c")}
PLUSH_TABLE = (0x1000811c, "6c810010648100105c810010")
PLUSH_STRINGS = {0x1000816c: b"ChewA\0", 0x10008164: b"ChewB\0", 0x1000815c: b"ChewC\0"}
# The Rag's and the Towel's own SetUsed: foley type 1 and nothing else.
RAG_SET_USED = {"Rag": (0x100016e0, "2bd1af3e12d812ac3b0f30107035a548a088c95b1ec87ff2a08f4712c4f6e2f2"),
                "Towel": (0x100016f0, "0d825ee240fbfc24285a3e8d733bce9579a8aec6aa2e608f26cd03da7827492f")}
RAG_BYTES = "8b016aff6a01ff9084030000c20400"
# The groups a use shows that the hand does not, with the filmstrip of each toy and the count of their frames.
FILMS = {"firetruck": ("Firetruck", "TRUK_F1", {"UsedA": 41}), "train": ("Train", "TRAIN_X1", {"UsedA": 10}),
         "plane": ("Plane", "PLANE_X1", {"UsedA": 28}), "beach-ball": ("Beach Ball", "BALL_B2", {"UsedA": 48}),
         "stuffed-man": ("Stuffed Man", "CHEW_W1", {"UsedA": 16}),
         "dogz-plush": ("Dogz Plush", "CHEW_D1", {"ChewA": 9, "ChewB": 9, "ChewC": 10}),
         "catz-plush": ("Catz Plush", "CHEW_C1", {"ChewA": 9, "ChewB": 9, "ChewC": 10})}
# The toys of the pages that keep AlpoSprite::SetUsed and whose filmstrip names no UsedA, so a use shows DroppedA.
NO_USED_A = {"Drum": "DRUM_X1", "Sponge": "SPONGE_X1", "Thermometer": "THERMOMETER_X1",
             "Cracker Box": "CRACKER_BOX_X1", "Cookie Jar": "COOKIE_JAR_X1", "Watering Can": "WCAN_X1",
             "Cuckoo Clock": "CLOC_C1", "Rubber Ducky": "DUCKY_X1", "Rag": "RAG_X1", "Towel": "TOWEL_X1"}


def film(game: Path, toy: str, name: str) -> list[dict]:
    module = PeFile(game / "Resource/Toyz" / f"{toy}.toy")
    return decode_legacy_filmstrip(module.get("FLH", name), module.get("FLM", name))["frames"]


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare what a used toy does.")
class InstalledToyUsedTests(unittest.TestCase):
    def test_executable_routines(self):
        path = Path(GAME_DIR) / "Babyz.exe"
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), EXE_HASH)
        exe = pefile.PE(str(path))
        base = exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x400000)
        for start, end, digest in EXE_ROUTINES:
            self.assertEqual(hashlib.sha256(exe.get_data(start - base, end - start)).hexdigest(), digest, hex(start))
        # Sprite_Chew makes its toys eligible for a basket, the travelling chest and the bathtub.
        for address, expected in ((0x697446, "c682cc3d000001"), (0x697450, "c680cd3d000001"),
                                  (0x69746e, "c680d33d000001"), CHEW_SET_USED, BRUS_SET_USED):
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in EXE_STRINGS.items():
            self.assertEqual(exe.get_data(address - base, len(text)), text, hex(address))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltToyUsedTests(unittest.TestCase):
    def test_stuffed_man_uses_sprite_chew_and_squeaks_only_on_pickup_and_use(self):
        path = Path(GAME_DIR) / "Resource/Toyz/Stuffed Man.toy"
        toy = PeFile(path)
        self.assertEqual(catalogue(toy), [{"name": "Sprite_Chew_W1", "id": 10014, "flags": 3}])
        listing = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", "SOUNDS_CHEW_W1"))
        self.assertEqual(sound_paths(toy, listing)[1], ["TSqueeze1.wav", "TSqueeze2.wav"])
        module = pefile.PE(str(path))
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[0x10002240], "??0Sprite_Chew@@QAE@XZ")
        self.assertEqual(imports[0x10002108], "?SetUsed@Sprite_Chew@@UAEXPAVAlpoSprite@@@Z")
        self.assertEqual(imports[0x1000206c], "?RunUpdate@ToySprite@@UAEXXZ")
        self.assertEqual(imports[0x10002028], "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z")
        self.assertEqual(imports[0x10002480], "rand")
        # RVAs in Stuffed Man.toy. Keep the base SetUsed and update, with no plush quiet counter.
        for rva, expected in (
                (0x1383, "ff1540220010"), (0x138f, "c706a0250010c786503b000068250010"),
                (0x25a0 + 0x354, "5c180010"), (0x185c, "ff2508210010"),
                (0x2568 + 8, "72170010"), (0x1772, "ff256c200010"),
                (0x25a0 + 0x3e8, "20110010"), (0x25a0 + 0x384, "80120010"),
                # Type 14, flavor 10, size 35–45, friction 28–32, bounce 15–25, Comforting 50.
                (0x1129, "0f8435010000"), (0x1133, "6a0e6a02ff903c020000"),
                (0x114d, "6a0a6a078bceff903c020000"), (0x1159, "8b3d80240010"),
                (0x1161, "ffd7c1f80299b90b000000f7f98bce83c223526a08ff933c020000"),
                (0x119b, "ffd7c1f80299b905000000f7f98bce83c21c526a0aff933c020000"),
                (0x122b, "ffd7c1f80299b90b000000f7f98bce83c20f526a1aff933c020000"),
                (0x1248, "6a326a1d8bceff923c020000"), (0x1255, "c786a83d000001000000"),
                (0x1264, "c786a83d000001000000"),
                # Types 0 and 5 select (rand() >> 2) % 2 through PlaySoundIndex at +0x380.
                # All others pass through to AlpoSprite::PlayFoleySound.
                (0x1287, "85c0568bf1741a83f80574158b4c242051508bceff1528200010"),
                (0x12b3, "ff1580240010c1f802250100008079054883c8fe408d54241850528bceff9780030000")):
            self.assertEqual(module.get_data(rva, len(expected) // 2).hex(), expected, hex(rva))

    def test_plush_rag_and_towel_modules(self):
        game = Path(GAME_DIR)
        for name, (address, digest, module_hash) in PLUSH_SET_USED.items():
            with self.subTest(module=name):
                path = game / "Resource/Toyz" / f"{name}.toy"
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), module_hash)
                module = pefile.PE(str(path))
                base = module.OPTIONAL_HEADER.ImageBase
                self.assertEqual(base, 0x10000000)
                self.assertEqual(hashlib.sha256(module.get_data(address - base, 0x70)).hexdigest(), digest)
                table, expected = PLUSH_TABLE
                self.assertEqual(module.get_data(table - base, len(expected) // 2).hex(), expected)
                for at, text in PLUSH_STRINGS.items():
                    self.assertEqual(module.get_data(at - base, len(text)), text, hex(at))
        for name, (address, module_hash) in RAG_SET_USED.items():
            with self.subTest(module=name):
                path = game / "Resource/Toyz" / f"{name}.toy"
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), module_hash)
                module = pefile.PE(str(path))
                self.assertEqual(module.get_data(address - module.OPTIONAL_HEADER.ImageBase,
                                                 len(RAG_BYTES) // 2).hex(), RAG_BYTES)

    def test_filmstrips_name_the_groups_a_use_shows(self):
        game = Path(GAME_DIR)
        self.assertEqual(set(USED_GROUPS), set(FILMS))
        for kind, (toy, name, counts) in FILMS.items():
            with self.subTest(toy=toy):
                frames = film(game, toy, name)
                self.assertEqual(USED_GROUPS[kind], tuple(counts))
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, name, group)))
                                  for group in counts}, counts)
        for toy, name in NO_USED_A.items():
            with self.subTest(toy=toy):
                self.assertNotIn("UsedA", [frame["name"] for frame in film(game, toy, name)])


if __name__ == "__main__":
    unittest.main()
