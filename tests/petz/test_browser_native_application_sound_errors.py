"""Production routes native sound playback failures to diagnostics instead of throwing."""

from pathlib import Path
import unittest

SOURCE = (Path(__file__).resolve().parents[2] / "web" / "petz" / "browser-native-application.js").read_text(encoding="utf-8")


class BrowserNativeApplicationSoundErrorTests(unittest.TestCase):
    def test_sound_playback_errors_are_recorded_diagnostics(self):
        # native-sound-playback.js lets the native catch continuation resume
        # after a normal return; a missing callback would throw instead.
        self.assertIn("reportSoundPlaybackError:(...a)=>diagnostics.push(['sound-playback-error',...a])", SOURCE)


if __name__ == "__main__":
    unittest.main()
