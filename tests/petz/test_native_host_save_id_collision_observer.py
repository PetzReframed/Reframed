"""Durable color acceptance must require an explicit complete sidecar."""
import unittest
from tests.petz.check_browser_native_host_save_id_collision import color_matches

class ColorSidecarTests(unittest.TestCase):
    def test_exact_sidecar_and_invalid_saved_values(self):
        self.assertTrue(color_matches(bytes([3,0,0,0]),3))
        for raw in [None,b'',bytes([3]),bytes([7,0,0,0]),bytes([3,0,0,0,0])]:
            with self.subTest(raw=raw):self.assertFalse(color_matches(raw,3))

if __name__=='__main__':unittest.main()
