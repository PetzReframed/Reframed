"""Sounds kind (tools/assets/kinds/sounds.py): every WAV resource becomes a valid .wav and comes back byte for byte."""
from collections import Counter
import io
import json
import os
from pathlib import Path
import struct
import unittest
import wave

from tools.assets.kinds import Entry, roundtrip
from tools.assets.kinds import sounds

ROOT = Path(__file__).resolve().parents[1]
PCM8 = struct.pack("<HHIIHH", 1, 1, 22050, 22050, 1, 8)
IMA = struct.pack("<HHIIHHHH", 17, 1, 22050, 11100, 512, 4, 2, 1017)


def chunk(name, body, pad=b"\0"):
    return name + struct.pack("<I", len(body)) + body + (pad if len(body) & 1 else b"")


def riff(*chunks, size=None):
    body = b"WAVE" + b"".join(chunks)
    return b"RIFF" + struct.pack("<I", len(body) if size is None else size) + body


def ima_payload(samples):
    """Valid IMA ADPCM blocks (predictor 0, step index 0) holding exactly samples."""
    full, rest = divmod(samples, 1017)
    return (bytes(4) + (bytes(range(256)) * 2)[:508]) * full + (bytes(4) + bytes(range(1, 256))[:rest // 2] if rest else b"")


def nibble_packed(samples=1100):
    """An IMA resource as the game's packer wrote it: data size = fact // 2, RIFF size 7 or 8 too large."""
    payload = ima_payload(samples)
    body = b"WAVE" + chunk(b"fmt ", IMA) + chunk(b"fact", struct.pack("<I", samples)) + b"data" + struct.pack(
        "<I", samples // 2) + payload
    return b"RIFF" + struct.pack("<I", len(body) + 8 - (len(payload) & 1)) + body


def module(*resources, install="Resource/Test.dll"):
    entries = [Entry(kind, name, 1033, data=data, install=install, size=len(data)) for kind, name, data in resources]
    for entry in entries:
        entry.module_entries = entries
    return entries


class SoundConversionTests(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr, sounds, "_table", None)

    def test_valid_file_is_stored_unchanged(self):
        data = riff(chunk(b"fmt ", PCM8), chunk(b"data", b"\x80\x81\x82"))
        self.assertEqual(sounds.wav_problems(data), [])
        self.assertEqual(sounds.to_file(data), ({".wav": data}, {}))

    def test_nibble_counted_ima_gets_full_data_chunk_and_restores_exactly(self):
        shipped = nibble_packed()
        self.assertIn("the data chunk ends before the audio does", sounds.wav_problems(shipped))
        files, note = sounds.to_file(shipped)
        wav = files[".wav"]
        self.assertEqual(sounds.wav_problems(wav), [])
        self.assertEqual(wav[:-1][-557:], ima_payload(1100))  # 557 audio bytes untouched, then the added pad byte
        self.assertEqual(note["shipped"], {"riffSize": len(shipped) - 1, "dataSize": 550, "padAdded": True})
        self.assertEqual(sounds.from_file(files, json.loads(json.dumps(note))), shipped)

    def test_riff_size_and_missing_pad_are_header_only(self):
        oversized = riff(chunk(b"fmt ", PCM8), chunk(b"data", b"\x80\x81"), size=46)  # the file length, as packed
        files, note = sounds.to_file(oversized)
        self.assertEqual(note["shipped"], {"riffSize": 46})
        self.assertEqual(sounds.from_file(files, note), oversized)
        unpadded = riff(chunk(b"fmt ", PCM8), chunk(b"data", b"\x80\x81\x82", pad=b""))
        files, note = sounds.to_file(unpadded)
        self.assertEqual(note["shipped"], {"riffSize": len(unpadded) - 8, "padAdded": True})
        self.assertEqual(len(files[".wav"]), len(unpadded) + 1)
        self.assertEqual(sounds.from_file(files, note), unpadded)

    def test_filler_chunk_after_complete_data_is_valid(self):
        data = riff(chunk(b"fmt ", IMA), chunk(b"fact", struct.pack("<I", 1017)), chunk(b"data", ima_payload(1017)),
                    chunk(b"\0\0\0\0", bytes(8)))
        self.assertEqual(sounds.to_file(data), ({".wav": data}, {}))

    def test_replaced_sound_is_used_as_it_is(self):
        files, note = sounds.to_file(nibble_packed())
        replacement = riff(chunk(b"fmt ", PCM8), chunk(b"data", b"\x80" * 10))
        self.assertEqual(sounds.from_file({".wav": replacement}, note), replacement)

    def test_unconvertible_resource_keeps_raw_bytes(self):
        files, note = sounds.to_file(b"not a wave")
        self.assertEqual(files, {".raw": b"not a wave"})
        self.assertIn("not a RIFF/WAVE file", note["raw"])
        self.assertTrue(note["preview"].startswith("none"))
        self.assertEqual(sounds.from_file(files, note), b"not a wave")

    def test_module_names_groups_labels_and_index(self):
        def wav(n):
            return riff(chunk(b"fmt ", PCM8), chunk(b"data", bytes([n]) * 4))
        lists = (b"Sounds root path=Art\\Sprites\\Case\\Sounds\r\nCaseOpen01.wav\r\nCaseOpen02.wav\r\n",
                 b"Sounds root path=.\r\nArt\\Sprites\\Door\\Sounds\\DoorBump01.wav\r\n"
                 b"Art\\Sprites\\Door\\Sounds\\DoorBump02.wav\r\nArt\\Sprites\\Sounds\\fo_chew01.wav\r\n")
        waves = module(("WAV", "CASEOPEN01", wav(1)), ("WAV", "CASEOPEN02", wav(2)), ("WAV", "DOORBUMP01", wav(3)),
                       ("WAV", "DOORBUMP02", wav(4)), ("WAV", "FO_CHEW01", wav(5)), ("WAV", "LONELY", wav(6)))
        named_by = module(("TXT", "SOUNDS_CASE", lists[0]), ("TXT", "SOUNDS_DOOR", lists[1]), install="Resource/Rez.dll")
        sounds.prepare(waves + named_by)
        files = sounds.to_files(waves)
        self.assertEqual([entry.file for entry in waves],
                         ["sounds/case/CASEOPEN01.wav", "sounds/case/CASEOPEN02.wav", "sounds/door/DOORBUMP01.wav",
                          "sounds/door/DOORBUMP02.wav", "sounds/FO_CHEW01.wav", "sounds/LONELY.wav"])
        self.assertEqual([entry.note["label"] for entry in waves],
                         ["CaseOpen01", "CaseOpen02", "DoorBump01", "DoorBump02", "fo_chew01", "LONELY"])
        index = json.loads(files["sounds.json"])
        self.assertEqual(index["DOORBUMP02"], {"file": "sounds/door/DOORBUMP02.wav", "label": "DoorBump02",
                                               "format": "PCM 8-bit, 22050 Hz, mono, 0.000 s",
                                               "lists": {"Rez.dll SOUNDS_DOOR": [1]}})
        self.assertNotIn("lists", index["LONELY"])
        self.assertEqual(roundtrip(sounds, waves), [])

    def test_module_with_own_lists_is_labelled_without_prepare_and_not_split(self):
        def wav(n):
            return riff(chunk(b"fmt ", PCM8), chunk(b"data", bytes([n]) * 2))
        entries = module(("WAV", "TY_BALL01", wav(1)), ("WAV", "TY_BALL02", wav(2)), ("WAV", "ORGAN01", wav(3)),
                         ("WAV", "ORGAN02", wav(4)),
                         ("TXT", "SOUNDS_BALL", b"Sounds root path=.\r\nArt\\Sprites\\Toyz\\Ball\\Sounds\\ty_ball01.wav\r\n"
                          b"Art\\Sprites\\Toyz\\Ball\\Sounds\\ty_ball02.wav\r\nArt\\Trn\\Sounds\\Organ01.wav\r\n"
                          b"Art\\Trn\\Sounds\\Organ02.wav\r\n"))
        sounds.to_files(entries[:4])
        self.assertEqual([(entry.file, entry.note["label"]) for entry in entries[:4]],
                         [("sounds/TY_BALL01.wav", "ty_ball01"), ("sounds/TY_BALL02.wav", "ty_ball02"),
                          ("sounds/ORGAN01.wav", "Organ01"), ("sounds/ORGAN02.wav", "Organ02")])


def sound_entries(root):
    """(install path, WAV entries, WAV + TXT entries) per module; other resources are dropped to save memory."""
    from tools.assets.pe import modules
    found = []
    for install, module in modules(root):
        kept = [entry for entry in module.entries if entry.type in sounds.TYPES or entry.type == "TXT"]
        for entry in kept:
            entry.module_entries = kept
        found.append((install, [entry for entry in kept if entry.type in sounds.TYPES], kept))
    return found


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for the original sound round trip")
class OriginalSoundTests(unittest.TestCase):
    def setUp(self):
        self.addCleanup(setattr, sounds, "_table", None)

    def check_tree(self, root):
        found = sound_entries(root)
        sounds.prepare([entry for _, _, everything in found for entry in everything])
        report, totals = [], Counter()
        for install, entries, _ in found:
            if not entries:
                continue
            files = sounds.to_files(entries)
            for entry in entries:
                self.assertNotIn("raw", entry.note, f"{install} {entry.name}")
                self.assertEqual(sounds.wav_problems(files[entry.file]), [], f"{install} {entry.name}")
            self.assertEqual(roundtrip(sounds, entries), [], install)
            counts = Counter("corrected" if "shipped" in entry.note else "as is" for entry in entries)
            counts["sounds"] = len(entries)
            totals.update(counts)
            report.append(f"  {install}: {counts['sounds']} ({counts['as is']} as is, {counts['corrected']} corrected)")
        print(f"\n{root}: {totals['sounds']} sounds in {len(report)} modules, {totals['as is']} stored as is, "
              f"{totals['corrected']} with corrected header sizes, 0 raw\n" + "\n".join(report))
        return totals

    def test_every_installed_sound_round_trips(self):
        totals = self.check_tree(Path(os.environ["PETZ_GAME_DIR"]))
        self.assertEqual((totals["sounds"], totals["as is"], totals["corrected"]), (4302, 1589, 2713))

    def test_every_project_source_sound_round_trips(self):
        if not (ROOT / "build/assets/source/Resource").is_dir():
            self.skipTest("build/assets/source is not checked out")
        self.check_tree(ROOT / "build/assets/source")

    def test_loose_sounds_are_playable_wave_files(self):
        from petz.audio import decode_wave
        game = Path(os.environ["PETZ_GAME_DIR"])
        paths = sorted([*(game / "Resource/Songz").glob("*"), *(game / "Resource/Playscene Editor").glob("*"),
                        *(ROOT / "build/assets/source/bunny-sounds").glob("*.wav")])
        quirks = Counter()
        for path in paths:
            data = path.read_bytes()
            problems = sounds.wav_problems(data)
            self.assertLessEqual(set(problems), {"RIFF size differs from the file length",
                                                 "chunks do not end at the end of the file"}, path)
            quirks.update(problems)
            metadata, pcm = decode_wave(data)
            with wave.open(io.BytesIO(pcm), "rb") as reader:
                self.assertEqual(reader.getnframes(), metadata["sampleCount"], path)
        print(f"\n{len(paths)} loose sounds (songs, Editor, bunny): {dict(quirks)}")
        self.assertGreaterEqual(len(paths), 62)


if __name__ == "__main__":
    unittest.main()
