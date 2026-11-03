"""The pig and bunny sound row tables against the installed sound lists.

web/native-pig-bunny-sounds.js maps a pig's or bunny's young rows (newborn, infant
and the puppy/kitten bands, which name sharedsnd puppy, kitten, high and med
recordings) and the pig's dog-voice rows (sharedsnd\\low) to rows of its own list.
Every source row must name such a recording, every target row a Pig.dog recording
(pig) or an adult row of Bunny.cat's list (bunny), and no never-shipped row is mapped.
"""
import json
import subprocess
import unittest
from pathlib import Path

from petz.assets import PeFile

RESOURCE = Path(r"D:\Others\Petz 5\Resource")
PIG, BUNNY = RESOURCE / "Dogz" / "Pig.dog", RESOURCE / "Catz" / "Bunny.cat"
ROOT = Path(__file__).parents[1]
NODE = r"C:\Program Files\nodejs\node.exe"
DUMP = ("import('./web/native-pig-bunny-sounds.js').then(m=>console.log(JSON.stringify("
        "Object.fromEntries(Object.entries(m.NATIVE_PIG_BUNNY_SOUND_ROWS).map(([k,v])=>[k,[...v]])))))")


def sound_rows(path, name):
    pe = PeFile(path)
    found = [r for r in pe.resources if r.kind == "TXT" and r.name.upper() == name]
    text = pe.data[found[0].offset:found[0].offset + found[0].size].decode("latin-1")
    return [line.strip().lower() for line in text.replace("\r", "").split("\n")[1:]]


def wavs(path):
    return {r.name.lower() for r in PeFile(path).resources if r.kind == "WAV"}


@unittest.skipUnless(PIG.is_file() and BUNNY.is_file() and Path(NODE).is_file(), "Petz 5 install and Node required")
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
        for source, target in self.tables["Bunny.cat"]:
            self.assertNotEqual(target["pitch"], 1)
            self.assertTrue(source in range(203, 286) or source >= 483, source)
            self.assertNotIn(rows[source], ("", "none", "none.wav"), source)
            self.assertTrue(target["row"] < 483 and rows[target["row"]].startswith("sharedsnd\\all\\"), target)
        mapped = {source for source, _ in self.tables["Bunny.cat"]}
        for index, name in enumerate(rows):
            if name.startswith("sharedsnd\\kitten\\"):
                self.assertIn(index, mapped, (index, name))
        self.assertNotIn(463, mapped)  # bw_grunts: another breed's sound, silent in the original


if __name__ == "__main__":
    unittest.main()
