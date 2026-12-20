"""Compare the Nursery's seven crib recordings with the WAV and FLAC clips a page plays.
Node runs the game's codec. PETZ_FLAC_TOOLS enables a second comparison with the reference encoder."""

from base64 import b64decode
import os
from pathlib import Path
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from server.petz.audio import decode_wave
from tests.babyz.test_sound_bank_format import NODE, samples
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.nursery_crib import CRIB_SOUNDS
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.petz.assets import sounds_flac

GAME = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME, "Set BABYZ_GAME_DIR to the rebuilt source or the Babyz installation.")
@unittest.skipUnless(NODE, "Node.js runs the game's FLAC codec.")
class CribRecordings(unittest.TestCase):
    def check_crib(self, encoder):
        room = PeFile(Path(GAME) / NURSERY_MODULE)
        language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
        # The stream cache keys on the WAV bytes alone. Each encoder must produce its own clips.
        with patch.dict(os.environ), patch.dict(sounds_flac._PACKED, clear=True):
            os.environ.pop(sounds_flac.TOOLS, None)
            os.environ.pop(sounds_flac.OWN, None)
            plain = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
            os.environ.update(encoder)
            packed = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
        self.assertEqual((plain["crib"], packed["crib"]), (list(range(7)), list(range(7))))
        self.assertEqual((len(plain["clips"]), len(packed["clips"])), (7, 7))
        for slot, (wav_url, flac_url) in enumerate(zip(plain["clips"], packed["clips"])):
            with self.subTest(slot=slot):
                self.assertTrue(wav_url.startswith("data:audio/wav;base64,"))
                self.assertTrue(flac_url.startswith("data:audio/flac;base64,"))
                wav, flac = (b64decode(url.split(",", 1)[1]) for url in (wav_url, flac_url))
                # Both banks use the same sound list. Check its order independently against CRIB1 through CRIB7.
                info, original = decode_wave(room.get("WAV", f"CRIB{slot + 1}"))
                self.assertEqual((info["codec"], info["channels"], info["sampleRate"]), (17, 1, 22050))
                self.assertEqual(samples(wav), samples(original))
                self.assertLess(len(flac), len(wav))
                self.assertEqual(samples(sounds_flac.decode(flac)), samples(wav))


class RebuiltSoundBankFlacTests(CribRecordings):
    def test_the_game_codec_preserves_the_crib_recordings_in_slot_order(self):
        self.check_crib({sounds_flac.OWN: "own"})


class InstalledSoundBankFlacTests(CribRecordings):
    @unittest.skipUnless(os.environ.get(sounds_flac.TOOLS),
                         "Set PETZ_FLAC_TOOLS to the folder of the reference flac program.")
    def test_the_crib_s_flac_streams_hold_its_decoded_recordings(self):
        self.check_crib({sounds_flac.TOOLS: os.environ[sounds_flac.TOOLS]})


if __name__ == "__main__":
    unittest.main()
