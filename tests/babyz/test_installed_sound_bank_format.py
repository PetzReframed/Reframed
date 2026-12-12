"""The crib's recordings as a page prepared with the reference flac program carries them, compared with a supplied
Babyz installation (babyz/README.md#sounds-of-the-prepared-pages). Needs BABYZ_GAME_DIR, PETZ_FLAC_TOOLS and Node.js,
which runs the project's FLAC decoder (tools/petz/sound_flac.mjs)."""

from base64 import b64decode
import os
from pathlib import Path
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from tests.babyz.test_sound_bank_format import samples
from tools.babyz.nursery_browser import sound_bank
from tools.babyz.nursery_crib import CRIB_SOUNDS
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.petz.assets import sounds_flac

GAME = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME, "Set BABYZ_GAME_DIR to the Babyz installation to compare its recordings.")
@unittest.skipUnless(os.environ.get(sounds_flac.TOOLS),
                     "Set PETZ_FLAC_TOOLS to the folder of the reference flac program to store the recordings as FLAC.")
class InstalledSoundBankFlacTests(unittest.TestCase):
    def test_the_crib_s_flac_streams_hold_its_decoded_recordings(self):
        # The seven crib recordings are mono IMA ADPCM (babyz/nursery.md), so this covers the expanded 16-bit PCM.
        room = PeFile(Path(GAME) / NURSERY_MODULE)
        language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
        with patch.dict(os.environ):
            tools = os.environ.pop(sounds_flac.TOOLS)
            os.environ.pop(sounds_flac.OWN, None)
            plain = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
            os.environ[sounds_flac.TOOLS] = tools
            packed = sound_bank(room, room, language, "SOUNDS_AREA_NURSERY_CRIB", CRIB_SOUNDS)
        self.assertEqual((plain["crib"], packed["crib"]), (list(range(7)), list(range(7))))
        self.assertEqual((len(plain["clips"]), len(packed["clips"])), (7, 7))
        for slot, (wav_url, flac_url) in enumerate(zip(plain["clips"], packed["clips"])):
            with self.subTest(slot=slot):
                self.assertTrue(wav_url.startswith("data:audio/wav;base64,"))
                self.assertTrue(flac_url.startswith("data:audio/flac;base64,"))
                wav, flac = (b64decode(url.split(",", 1)[1]) for url in (wav_url, flac_url))
                self.assertLess(len(flac), len(wav))
                self.assertEqual(samples(sounds_flac.decode(flac)), samples(wav))


if __name__ == "__main__":
    unittest.main()
