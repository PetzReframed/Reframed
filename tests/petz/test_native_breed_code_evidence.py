"""Independent pefile audit of the program sections of every shipped breed module (web/petz/native-breed-code-evidence.js).

The table says which bytes of a breed file are its program and which ranges of them a renaming or rebuilding tool may
change; a player's breed file is admitted by it (web/petz/custom-breed-file.js). The rows are rebuilt here from the
original files and compared whole.
"""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
import pefile

CODE = (".text", ".rdata", ".data")
KEEP = ("LNZ", "SCP", "TXT", "BHD", "BDT", "SPR")


def rows(ROOT):
    out = []
    for folder, suffix in (("Catz", ".cat"), ("Dogz", ".dog")):
        for path in sorted((ROOT / folder).glob("*" + suffix), key=lambda p: p.name):
            data = path.read_bytes()
            pe = pefile.PE(data=data)
            sections = {s.Name.rstrip(b"\0").decode(): s for s in pe.sections}
            assert list(sections)[:3] == list(CODE), path.name
            masks = []

            def mask(rva, size, kind):
                for index, name in enumerate(CODE):
                    s = sections[name]
                    if s.VirtualAddress <= rva and rva + size <= s.VirtualAddress + min(s.Misc_VirtualSize, s.SizeOfRawData):
                        masks.append([index, rva - s.VirtualAddress, size, kind])
                        return
                raise AssertionError((path.name, hex(rva), size))

            def text_at(rva):
                raw = pe.get_data(rva, 64)
                return raw[:raw.index(b"\0")]

            export = pe.OPTIONAL_HEADER.DATA_DIRECTORY[0]
            name_rva = struct.unpack("<I", pe.get_data(export.VirtualAddress + 12, 4))[0]
            assert text_at(name_rva).decode() == path.name
            mask(name_rva, len(path.name), 0)
            resources = {}
            for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries:
                kind_name = str(kind.name) if kind.name is not None else str(kind.id)
                for entry in kind.directory.entries:
                    entry_name = str(entry.name) if entry.name is not None else str(entry.id)
                    leaf = entry.directory.entries[0].data.struct
                    resources[(kind_name, entry_name.upper())] = pe.get_data(leaf.OffsetToData, leaf.Size)
            sprite = resources[("10", "1003")][4:36].split(b"\0")[0]
            data_section = sections[".data"]
            blob = data_section.get_data()[:data_section.Misc_VirtualSize]
            found = 0
            start = 0
            while True:  # the class name and every run-time type name that holds it
                at = blob.find(sprite, start)
                if at < 0:
                    break
                begin = at
                while begin > 0 and 32 <= blob[begin - 1] < 127:
                    begin -= 1
                end = blob.index(b"\0", at)
                assert all(32 <= b < 127 for b in blob[begin:end])
                mask(data_section.VirtualAddress + begin, end - begin, 0)
                found += 1
                start = end
            assert found >= 2, (path.name, found)
            debug = pe.OPTIONAL_HEADER.DATA_DIRECTORY[6]
            mask(debug.VirtualAddress, debug.Size, 1)
            masks.sort()
            row_sections = []
            for index, name in enumerate(CODE):
                s = sections[name]
                assert s.Misc_VirtualSize <= s.SizeOfRawData
                body = bytearray(data[s.PointerToRawData:s.PointerToRawData + s.Misc_VirtualSize])
                for section, offset, size, _kind in masks:
                    if section == index:
                        body[offset:offset + size] = bytes(size)
                row_sections.append([name, s.VirtualAddress, s.Misc_VirtualSize, sha256(body).hexdigest()])
            required = sorted(f"{k}:{n}" for (k, n) in resources if k in KEEP) + ["6:63", "10:1003"]
            assert ("6", "63") in resources
            record = resources[("10", "1003")]
            assert len(record) == 76 and struct.unpack("<i", record[:4])[0] == 1
            out.append({"name": path.name, "sha256": sha256(data).hexdigest(), "id": struct.unpack("<i", record[68:72])[0],
                        "flags": struct.unpack("<i", record[72:76])[0], "sections": row_sections, "masks": masks, "required": required})
    return out


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBreedCodeEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = Path("web/petz/native-breed-code-evidence.js").read_text()
        cls.rows = json.loads(source.split("Object.freeze(", 1)[1].split(".map(row", 1)[0])
        cls.rebuilt = rows(Path(os.environ["PETZ_GAME_DIR"]) / "Resource")

    def test_all32_rows_are_the_original_program_sections(self):
        self.assertEqual(len(self.rows), 32)
        self.assertEqual(self.rows, self.rebuilt)

    def test_every_program_is_distinct_and_masks_cover_only_names_and_the_debug_directory(self):
        self.assertEqual(len({tuple(s[3] for s in row["sections"]) for row in self.rows}), 32)
        for row in self.rows:
            with self.subTest(module=row["name"]):
                self.assertEqual([s[0] for s in row["sections"]], list(CODE))
                self.assertEqual([m[3] for m in row["masks"]].count(1), 1)
                self.assertFalse(any(m[0] == 0 for m in row["masks"]), "no mask in .text")
                self.assertLessEqual(sum(m[2] for m in row["masks"]), 84 + 160)
                self.assertEqual(row["flags"] & 8 != 0, row["name"] in ("Bunny.cat", "Pig.dog"))


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR") and os.environ.get("PETZ4_GAME_DIR"), "Set PETZ_GAME_DIR and PETZ4_GAME_DIR")
class NativePetz4BreedCodeEvidenceTests(unittest.TestCase):
    def test_all22_petz4_rows_are_that_installations_program_sections_and_name_a_petz5_breed(self):
        source = Path("web/petz/native-breed-code-evidence.js").read_text()
        table = json.loads(source.split("NATIVE_PETZ4_BREED_CODE_EVIDENCE = Object.freeze(", 1)[1].split(".map(row", 1)[0])
        rebuilt = rows(Path(os.environ["PETZ4_GAME_DIR"]) / "Resource")
        self.assertEqual(table, [{key: row[key] for key in ("name", "sha256", "sections", "masks")} for row in rebuilt])
        petz5 = rows(Path(os.environ["PETZ_GAME_DIR"]) / "Resource")
        self.assertEqual(len(table), 22)
        self.assertLessEqual({row["name"] for row in table}, {row["name"] for row in petz5})
        # No Petz 4 program is a Petz 5 program, so the game a file was made for is never a guess.
        self.assertFalse({tuple(s[3] for s in row["sections"]) for row in table} & {tuple(s[3] for s in row["sections"]) for row in petz5})


if __name__ == "__main__":
    unittest.main()
