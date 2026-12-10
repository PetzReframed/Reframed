"""The pig and bunny sound row tables against the installed sound lists.

web/petz/native-pig-bunny-sounds.js maps a pig's or bunny's young rows (newborn, infant
and the puppy/kitten bands, which name sharedsnd puppy, kitten, high and med
recordings) and the pig's dog-voice rows (sharedsnd\\low) to rows of its own list.
Every source row must name such a recording, every target row a Pig.dog recording
(pig), and no never-shipped row is mapped. A bunny's rows play its port rabbit
recordings (resources/petz/sounds/bunnyz, pinned in server/petz/native_bunny_sounds.py) or,
for burp and hiccup, an adult row of Bunny.cat's list.
"""
import json
import os
import shutil
import subprocess
import unittest
from pathlib import Path

from server.petz.assets import PeFile
from server.petz.native_bunny_sounds import BUNNY_SOUND_FILES, BUNNY_SOUND_MODULE_SHA256
from tools.petz.assets.source import game_file

RESOURCE = Path(os.environ.get("PETZ_GAME_DIR", "")) / "Resource"
PIG, BUNNY = RESOURCE / "Dogz" / "Pig.dog", RESOURCE / "Catz" / "Bunny.cat"
ROOT = Path(__file__).parents[2]
NODE = os.environ.get("PETZ_NODE") or shutil.which("node")  # PETZ_NODE names another Node.js program
DUMP = ("import('./web/petz/native-pig-bunny-sounds.js').then(m=>console.log(JSON.stringify({...Object.fromEntries("
        "Object.entries(m.NATIVE_PIG_BUNNY_SOUND_ROWS).map(([k,v])=>[k,[...v]])),files:m.NATIVE_BUNNY_SOUND_FILES})))")


def sound_rows(path, name):
    pe = PeFile(path)
    found = [r for r in pe.resources if r.kind == "TXT" and r.name.upper() == name]
    text = pe.data[found[0].offset:found[0].offset + found[0].size].decode("latin-1")
    return [line.strip().lower() for line in text.replace("\r", "").split("\n")[1:]]


def wavs(path):
    return {r.name.lower() for r in PeFile(path).resources if r.kind == "WAV"}


@unittest.skipUnless(PIG.is_file() and BUNNY.is_file() and NODE, "Petz 5 install and Node required")
class PigBunnySoundRows(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        out = subprocess.run([NODE, "--no-warnings", "-e", DUMP], cwd=ROOT, capture_output=True, text=True, check=True)
        cls.tables = json.loads(out.stdout)

    def test_pig(self):
        rows, own = sound_rows(PIG, "PGSND"), wavs(PIG)
        young = ("sharedsnd\\puppy\\", "sharedsnd\\high\\", "sharedsnd\\med\\")
        for source, target in self.tables["Pig.dog"]:
            name = rows[source]
            if target["pitch"] != 1:
                self.assertTrue(source in range(258, 341) or source >= 543, source)
                self.assertTrue(name.startswith(young) or name.startswith("sharedsnd\\low\\"), (source, name))
            else:
                self.assertTrue(name.startswith("sharedsnd\\low\\") and source < 543, (source, name))
            to = rows[target["row"]]
            self.assertTrue(to.startswith("pg\\sounds\\") and to[10:-4] in own or to.startswith("sharedsnd\\all\\lick"), (target, to))
        mapped = {source for source, _ in self.tables["Pig.dog"]}
        # Every young row and every dog voice row with a recording is mapped; never-shipped rows are not.
        for index, name in enumerate(rows):
            if (name.startswith(young) or name.startswith("sharedsnd\\low\\")) and not name.endswith("none.wav"):
                self.assertIn(index, mapped, (index, name))
            if name.startswith("pg\\sounds\\") and name[10:-4] not in own:
                self.assertNotIn(index, mapped, (index, name))

    def test_bunny(self):
        rows = sound_rows(BUNNY, "BNSND")
        self.assertEqual(wavs(BUNNY), set())  # Bunny.cat ships no recordings of its own
        files = {name: [size, digest] for name, size, digest in BUNNY_SOUND_FILES}
        self.assertEqual(self.tables["files"], {BUNNY_SOUND_MODULE_SHA256: ["Catz/Bunny.cat", files]})
        young = lambda row: row in range(203, 214) or row in range(240, 286) or row >= 483
        for source, target in self.tables["Bunny.cat"]:
            self.assertNotIn(rows[source], ("", "none", "none.wav"), source)
            self.assertTrue(rows[source].startswith(("sharedsnd\\all\\", "sharedsnd\\kitten\\")), source)
            self.assertEqual(target["pitch"] != 1, young(source), source)
            if "file" in target:
                self.assertIn(target["file"], files)
                self.assertEqual(target["row"], source)
            else:  # burp and hiccup: an adult cat row, pitched up
                self.assertTrue(young(source) and target["row"] < 483 and rows[target["row"]].startswith("sharedsnd\\all\\"), target)
        mapped = dict(self.tables["Bunny.cat"])
        for index, name in enumerate(rows):
            if name.startswith("sharedsnd\\kitten\\"):
                self.assertIn(index, mapped, (index, name))
        # Every adult cat-voice row plays a rabbit recording at its own pitch.
        voice = ("lowcat_aphrodisiac", "comeoutcat", "lowcat_cooing", "ca_growl", "ca_hiss", "gchiss", "purr",
                 "ca_sigh", "ca_surprise", "si_surprise", "ca_whimper", "acnewya", "kbnewya", "ca_grunts")
        for index, name in enumerate(rows):
            if index < 483 and name.startswith("sharedsnd\\all\\") and name[14:].startswith(voice):
                self.assertIn("file", mapped.get(index, {}), (index, name))
                self.assertEqual(mapped[index]["pitch"], 1, (index, name))
        self.assertNotIn(463, mapped)  # bw_grunts: another breed's sound, silent in the original
        self.assertNotIn(0, mapped)  # toy sounds are unchanged

    def test_bunny_recordings(self):
        from hashlib import sha256
        from server.petz.audio import decode_wave
        folder = game_file("bunny-sounds")
        self.assertEqual({p.stem for p in folder.glob("*.wav")}, {name for name, _, _ in BUNNY_SOUND_FILES})
        for name, size, digest in BUNNY_SOUND_FILES:
            data = (folder / f"{name}.wav").read_bytes()
            self.assertEqual((len(data), sha256(data).hexdigest()), (size, digest), name)
            info, _ = decode_wave(data)
            self.assertEqual((info["codec"], info["channels"], info["sampleRate"], info["warnings"]), (1, 1, 22050, []), name)
            self.assertLess(info["duration"], 1.0, name)

    def test_bunny_startup_packet_carries_the_recordings(self):
        import base64
        from server.petz.import_assets import load_project_assets
        from server.petz.native_texture_resources import native_startup_resource_packet
        store = load_project_assets()
        ids = {path.name: breed_id for breed_id, (_, path) in store.breeds.items()}
        packet = native_startup_resource_packet(store, ids["Bunny.cat"])
        self.assertEqual([(r["type"], r["name"], r["size"], r["sha256"]) for r in packet["port"]],
                         [("WAV", name, size, digest) for name, size, digest in BUNNY_SOUND_FILES])
        folder = game_file("bunny-sounds")
        for row in packet["port"]:
            self.assertEqual(base64.b64decode(row["encoded"]), (folder / f"{row['name']}.wav").read_bytes())
        self.assertNotIn("port", native_startup_resource_packet(store, ids["Pig.dog"]))
        self.assertNotIn("port", native_startup_resource_packet(store, ids["Tabby.cat"]))

if __name__ == "__main__":
    unittest.main()
