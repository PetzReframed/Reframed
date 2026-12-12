"""The form of a prepared page's recordings (babyz/README.md#sounds-of-the-prepared-pages), on authored sounds: PCM WAV
without the reference flac program, FLAC with an encoder, and the files a hosted page keeps of each.

The FLAC case packs with the project's own encoder, asked for as only a test may (PETZ_FLAC_ENCODER=own), and decodes
with the project's decoder through Node (tools/petz/sound_flac.mjs); without Node it is skipped.
"""

from base64 import b64decode, b64encode
import io
import json
import math
import os
from pathlib import Path
import re
import shutil
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import wave

from server.petz.assets import PeFile
from server.petz.audio import decode_wave
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.nursery_browser import flac_sounds, sound_bank
from tools.petz.assets import sounds_flac

NODE = shutil.which("node")


def riff(fmt: bytes, data: bytes, fact: bytes = b"") -> bytes:
    body = b"WAVEfmt " + struct.pack("<I", len(fmt)) + fmt + fact + b"data" + struct.pack("<I", len(data)) + data
    return b"RIFF" + struct.pack("<I", len(body)) + body


def tone() -> bytes:
    """A 16-bit mono tone: FLAC makes it much smaller."""
    pcm = b"".join(struct.pack("<h", int(9000 * math.sin(2 * math.pi * 440 * i / 22050))) for i in range(6000))
    return riff(struct.pack("<HHIIHH", 1, 1, 22050, 44100, 2, 16), pcm)


def adpcm() -> bytes:
    """One block of mono IMA ADPCM, predictor 100 and 504 zero nibbles, which decode_wave expands to 505 16-bit
    samples of 100."""
    fmt = struct.pack("<HHIIHHHH", 17, 1, 22050, 11100, 256, 4, 2, 505)
    return riff(fmt, struct.pack("<hBB", 100, 0, 0) + bytes(252), b"fact" + struct.pack("<II", 4, 505))


def blip() -> bytes:
    """Two 8-bit samples: their FLAC stream is larger than the WAV file."""
    return riff(struct.pack("<HHIIHH", 1, 1, 8000, 8000, 1, 8), b"\x80\x90")


def samples(data: bytes) -> tuple:
    """A WAV file's channels, sample width, rate and samples, whatever its header holds past them."""
    with wave.open(io.BytesIO(data)) as reader:
        return reader.getparams()[:3], reader.readframes(reader.getnframes())


class SoundBankFormTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ)
        environment.start()
        self.addCleanup(environment.stop)
        os.environ.pop(sounds_flac.TOOLS, None)
        os.environ.pop(sounds_flac.OWN, None)
        sounds_flac._PACKED.clear()
        self.addCleanup(sounds_flac._PACKED.clear)
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        # A sound list of four slots: the tone, the ADPCM recording, the blip and the tone again.
        rows = "Sounds root path=.\r\ntone.wav\r\nadpcm.wav\r\nblip.wav\r\ntone.wav\r\n"
        (self.folder / "Sounds.toy").write_bytes(resource_pe({
            ("TXT", "SOUNDS_TEST"): rows.encode("ascii"), ("WAV", "TONE"): tone(), ("WAV", "ADPCM"): adpcm(),
            ("WAV", "BLIP"): blip()})[0])
        self.module = PeFile(self.folder / "Sounds.toy")
        self.waves = [decode_wave(data)[1] for data in (tone(), adpcm(), blip())]

    def bank(self) -> dict:
        language = self.module.resources[0].language
        return sound_bank(self.module, self.module, language, "SOUNDS_TEST", {"play": range(4)})

    def hosted(self, clips: list[str]) -> tuple[list[str], list[bytes]]:
        """The clips of a hosted page carrying the bank, and the files they name."""
        page = f'<script type="application/json" id="audio">{json.dumps({"clips": clips})}</script>'
        write_hosted_nursery(page, self.folder / "site")
        html = (self.folder / "site/index.html").read_text(encoding="utf-8")
        urls = json.loads(re.search(r'id="audio">(.*?)</script>', html)[1])["clips"]
        return urls, [(self.folder / "site" / url).read_bytes() for url in urls]

    def test_without_the_flac_program_a_page_carries_pcm_wav(self):
        self.assertFalse(flac_sounds())
        made = self.bank()
        self.assertEqual(made["play"], [0, 1, 2, 0])
        self.assertEqual(made["clips"], ["data:audio/wav;base64," + b64encode(wav).decode("ascii") for wav in self.waves])
        urls, files = self.hosted(made["clips"])
        self.assertTrue(all(re.fullmatch(r"\./assets/[0-9a-f]{64}\.wav", url) for url in urls), urls)
        self.assertEqual(files, self.waves)

    def test_a_folder_without_the_flac_program_stops_the_preparer(self):
        os.environ[sounds_flac.TOOLS] = str(self.folder)
        with self.assertRaisesRegex(sounds_flac.SoundError, "does not hold the flac program"):
            self.bank()

    @unittest.skipUnless(NODE, "Node.js runs the project's FLAC encoder and decoder (tools/petz/sound_flac.mjs)")
    def test_with_an_encoder_a_page_carries_flac_that_rebuilds_the_pcm(self):
        os.environ[sounds_flac.OWN] = "own"
        self.assertTrue(flac_sounds())
        made = self.bank()
        self.assertEqual(made["play"], [0, 1, 2, 0])
        # The tone and the expanded ADPCM recording are FLAC. The blip's stream would be larger, so it stays WAV.
        self.assertEqual([re.match(r"data:(audio/\w+);base64,", url)[1] for url in made["clips"]],
                         ["audio/flac", "audio/flac", "audio/wav"])
        data = [b64decode(url.split(",", 1)[1]) for url in made["clips"]]
        for flac, wav in zip(data[:2], self.waves):
            self.assertTrue(flac.startswith(b"fLaC"))
            self.assertLess(len(flac), len(wav))
            self.assertEqual(samples(sounds_flac.decode(flac)), samples(wav))
        self.assertEqual(data[2], self.waves[2])
        urls, files = self.hosted(made["clips"])
        self.assertEqual([url.rsplit(".", 1)[1] for url in urls], ["flac", "flac", "wav"])
        self.assertEqual(files, data)


if __name__ == "__main__":
    unittest.main()
