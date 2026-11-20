import io
import os
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch
import wave

from server.petz.assets import AssetError, AssetStore
from server.petz.audio import MAX_SAMPLES, AudioAssets, SoundLibrary, decode_wave


def chunk(name, body):
    return name + struct.pack("<I", len(body)) + body + b"\0" * (len(body) & 1)


def wav(fmt, payload, count=None):
    body = b"WAVE" + chunk(b"fmt ", fmt)
    if count is not None:
        body += chunk(b"fact", struct.pack("<I", count))
    body += chunk(b"data", payload)
    return b"RIFF" + struct.pack("<I", len(body)) + body


def ima(payload, count, block=5):
    fmt = struct.pack("<HHIIHHHH", 17, 1, 22050, 11025, block, 4, 2, (block - 4) * 2 + 1)
    return wav(fmt, payload, count)


def ms(payload, count, coefficient=(256, 0)):
    fmt = struct.pack("<HHIIHHHHHhh", 2, 1, 22050, 11025, len(payload), 4, 8,
                      (len(payload) - 7) * 2 + 2, 1, *coefficient)
    return wav(fmt, payload, count)


def samples(raw):
    metadata, output = decode_wave(raw)
    with wave.open(io.BytesIO(output), "rb") as reader:
        pcm = reader.readframes(reader.getnframes())
        return metadata, list(struct.unpack(f"<{len(pcm) // 2}h", pcm))


class AudioTests(unittest.TestCase):
    def test_ima_low_nibble_first(self):
        metadata, values = samples(ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 3))
        self.assertEqual(values, [0, 11, 13])
        self.assertEqual(metadata["sampleRate"], 22050)
        self.assertEqual(metadata["sampleCount"], 3)

    def test_ima_block_state_resets(self):
        payload = b"".join(struct.pack("<hBB", predictor, 0, 0) + b"\x11" for predictor in (100, -100))
        self.assertEqual(samples(ima(payload, 6))[1], [100, 101, 102, -100, -99, -98])

    def test_ima_clipping_and_fact_trimming(self):
        payload = struct.pack("<hBB", 32760, 88, 0) + b"\xf7"
        self.assertEqual(samples(ima(payload, 3))[1], [32760, 32767, -28669])
        self.assertEqual(samples(ima(payload, 2))[1], [32760, 32767])

    def test_ms_initial_order_high_nibble_and_adaptation(self):
        payload = struct.pack("<BHhh", 0, 16, 100, 50) + b"\x1f"
        self.assertEqual(samples(ms(payload, 4))[1], [50, 100, 116, 100])

    def test_ms_negative_prediction_uses_signed_shift(self):
        payload = struct.pack("<BHhh", 0, 16, -1, 0) + b"\x00"
        self.assertEqual(samples(ms(payload, 4, (128, 0)))[1], [0, -1, -1, -1])

    def test_pcm_stereo_and_original_rate_are_preserved(self):
        fmt = struct.pack("<HHIIHH", 1, 2, 11025, 22050, 2, 8)
        metadata, output = decode_wave(wav(fmt, bytes([0, 255, 128, 64])))
        with wave.open(io.BytesIO(output), "rb") as reader:
            self.assertEqual((reader.getnchannels(), reader.getframerate(), reader.getsampwidth()), (2, 11025, 1))
            self.assertEqual(reader.readframes(2), bytes([0, 255, 128, 64]))
        self.assertEqual(metadata["sampleCount"], 2)

    def test_known_petz_ima_packing_defect_is_reported(self):
        raw = bytearray(ima((struct.pack("<hBB", 0, 0, 0) + b"\x07") * 2, 6))
        offset = raw.index(b"data")
        struct.pack_into("<I", raw, offset + 4, 3)
        struct.pack_into("<I", raw, 4, len(raw))
        metadata, values = samples(bytes(raw))
        self.assertEqual(values, [0, 11, 13, 0, 11, 13])
        self.assertTrue(any("omitted block headers" in warning for warning in metadata["warnings"]))

    def test_single_unavailable_sample_is_reported_not_fabricated(self):
        metadata, values = samples(ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 4))
        self.assertEqual(values, [0, 11, 13])
        self.assertTrue(any("one sample" in warning for warning in metadata["warnings"]))
        with self.assertRaisesRegex(AssetError, "fact sample count"):
            decode_wave(ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 5))

    def test_truncated_chunks_bad_states_and_unknown_codecs_fail(self):
        good = ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 3)
        for raw in (b"no", good[:18], good[:-2],
                    ima(struct.pack("<hBB", 0, 89, 0) + b"\x00", 3),
                    ima(struct.pack("<hBB", 0, 0, 1) + b"\x00", 3),
                    ms(struct.pack("<BHhh", 1, 16, 0, 0) + b"\0", 4),
                    wav(struct.pack("<HHIIHH", 99, 1, 22050, 22050, 1, 8), b"\0")):
            with self.subTest(size=len(raw)), self.assertRaises(AssetError):
                decode_wave(raw)

    def test_sample_budget(self):
        fmt = struct.pack("<HHIIHH", 1, 1, 22050, 22050, 1, 8)
        with self.assertRaisesRegex(AssetError, "samples"):
            decode_wave(wav(fmt, b"\0" * (MAX_SAMPLES + 1)))

    def test_persistent_cache_survives_a_new_instance(self):
        raw = ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 3)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            first = AudioAssets(root).convert(Path("Example.dll"), raw, "SNIFF")
            self.assertEqual((root / first[0]["assetFile"]).read_bytes(), first[1])
            with patch("server.petz.audio.decode_wave", side_effect=AssertionError("Cache was not reused")):
                self.assertEqual(AudioAssets(root).convert(Path("Example.dll"), raw, "SNIFF"), first)

    def test_changed_or_corrupt_cache_is_regenerated_explicitly(self):
        raw = ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 3)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            metadata, pcm = AudioAssets(root).convert(Path("Example.dll"), raw, "SNIFF")
            (root / metadata["assetFile"]).write_bytes(b"corrupt")
            with self.assertLogs("petz", level="WARNING"):
                self.assertEqual(AudioAssets(root).convert(Path("Example.dll"), raw, "SNIFF")[1], pcm)

    def test_resource_names_cannot_escape_the_asset_folder(self):
        raw = ima(struct.pack("<hBB", 0, 0, 0) + b"\x07", 3)
        with tempfile.TemporaryDirectory() as directory:
            output = AudioAssets(Path(directory))
            metadata, _ = output.convert(Path("Example.dll"), raw, "..\\outside")
            self.assertTrue((output.root / metadata["assetFile"]).resolve().is_relative_to(output.root))
            with self.assertRaises(AssetError):
                output.convert(Path("..") / "outside", raw)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local sound integration tests")
class InstalledAudioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        cls.directory = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.directory.cleanup)
        cls.sounds = SoundLibrary(cls.store, Path(cls.directory.name))
        cls.bulldog = next(key for key, (_, path) in cls.store.breeds.items() if path.stem == "Bulldog")

    def test_original_bulldog_sniff_and_cache(self):
        metadata, pcm = self.sounds.clip(self.bulldog, 386)
        self.assertEqual((metadata["name"], metadata["soundList"], metadata["sampleCount"]),
                         ("BD_SNIFF01", "BDSND", 5538))
        with wave.open(io.BytesIO(pcm), "rb") as reader:
            self.assertEqual(reader.getnframes(), 5538)
            self.assertEqual(reader.getframerate(), 22050)
        self.assertIs(self.sounds.clip(self.bulldog, 386)[1], pcm)

    def test_missing_original_is_not_substituted(self):
        with self.assertRaisesRegex(AssetError, "XTRA01.*no matching"):
            self.sounds.clip(self.bulldog, 429)
        for index in (-1, True, 386.0, 100000):
            with self.assertRaises(AssetError):
                self.sounds.clip(self.bulldog, index)


if __name__ == "__main__":
    unittest.main()
