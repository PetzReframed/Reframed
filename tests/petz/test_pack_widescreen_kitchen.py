"""Native-center protection for prepared Kitchen art, without running codecs."""
from contextlib import redirect_stdout
import io
from pathlib import Path
import shutil
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

try:
    import cv2 as cv
    import numpy as np
except ImportError:
    cv = np = None


@unittest.skipIf(cv is None, 'OpenCV and NumPy are required for room-art packing checks')
class KitchenPackingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tools.petz import pack_widescreen_art
        cls.packer = pack_widescreen_art
        cv.setNumThreads(1)

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='kitchen-art-pack-')
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        self.args = SimpleNamespace(work=root/'work', output=root/'packed',
                                    cjxl=Path('cjxl'), djxl=Path('djxl'))
        self.args.work.mkdir()
        self.args.output.mkdir()
        self.original = np.full((768, 1024, 3), 71, dtype=np.uint8)
        self.picture = np.full((1080, 1920, 3), 173, dtype=np.uint8)
        self.picture[:768, 448:1472] = self.original

    def pack_without_codecs(self, name, original):
        shipping = []

        def codec(command, *, check):
            self.assertTrue(check)
            self.assertIn('--num_threads=1', command)
            if command[0] == 'cjxl':
                self.assertEqual(command[3:7], ['-d', '0', '-e', '7'])
                shipping.append(cv.imread(command[1], cv.IMREAD_UNCHANGED))
            else:
                self.assertEqual(command[0], 'djxl')
            # Preserve the PNG bytes between the mocked codec calls. This tests
            # packing and reconstruction, not JPEG XL encoding or visual quality.
            shutil.copyfile(command[1], command[2])

        with patch.object(self.packer.subprocess, 'run', side_effect=codec) as run:
            with redirect_stdout(io.StringIO()):
                self.packer.publish(self.picture, original, name, self.args)
        self.assertEqual(run.call_count, 2)
        self.assertTrue((self.args.output/name).is_file())
        self.assertEqual(list(self.args.work.iterdir()), [])
        self.assertEqual(len(shipping), 1)
        return shipping[0]

    def test_day_marks_only_the_dishwasher_strip_and_keeps_the_last_column_exception(self):
        self.picture[143:352, 448:485] = [13, 53, 101]
        self.picture[:768, 1471] = [5, 6, 7]
        before = self.picture.copy()
        shipping = self.pack_without_codecs('wide-p4-kitchen.jxl', self.original)
        self.assertEqual(shipping.shape, (1080, 1920, 4))
        expected_alpha = np.zeros((768, 1023), dtype=np.uint8)
        expected_alpha[143:352, :37] = 255
        np.testing.assert_array_equal(shipping[:768, 448:1471, 3], expected_alpha)
        expected_center = np.zeros((768, 1023, 3), dtype=np.uint8)
        expected_center[143:352, :37] = [13, 53, 101]
        np.testing.assert_array_equal(shipping[:768, 448:1471, :3], expected_center)
        for section in (np.s_[:, :448], np.s_[:, 1471:], np.s_[768:, 448:1471]):
            np.testing.assert_array_equal(shipping[section][..., :3], before[section])
            self.assertTrue(np.all(shipping[section][..., 3] == 255))
        self.assertEqual(int(shipping[0, 448, 3]), 0, 'the native-paint marker stays transparent')
        np.testing.assert_array_equal(self.picture, before)
        self.assertTrue(np.all(self.original == 71))

    def test_day_rejects_changes_outside_the_dishwasher_before_encoding_or_replacing_output(self):
        name = 'wide-p4-kitchen.jxl'
        output = self.args.output/name
        output.write_bytes(b'existing artwork')
        for x, y in [(37, 143), (0, 142), (0, 352), (500, 200), (1022, 100), (0, 0)]:
            with self.subTest(x=x, y=y):
                self.picture[y, 448+x] = [13, 53, 101]
                with patch.object(self.packer.subprocess, 'run') as run:
                    with self.assertRaisesRegex(ValueError, 'x0..36, y143..351'):
                        self.packer.publish(self.picture, self.original, name, self.args)
                run.assert_not_called()
                self.assertEqual(output.read_bytes(), b'existing artwork')
                self.assertEqual(list(self.args.work.iterdir()), [])
                self.picture[y, 448+x] = self.original[y, x]

    def test_night_keeps_the_complete_prepared_image_without_a_native_center_mask(self):
        self.picture[400, 900] = [21, 43, 65]
        before = self.picture.copy()
        shipping = self.pack_without_codecs('wide-p4-kitchenn.jxl', None)
        self.assertEqual(shipping.shape, (1080, 1920, 3))
        np.testing.assert_array_equal(shipping, before)
        np.testing.assert_array_equal(self.picture, before)


if __name__ == '__main__':
    unittest.main()
