"""Complete restored Circus backdrop packing, without running codecs."""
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
class CircusPackingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tools.petz import pack_widescreen_art
        cls.packer = pack_widescreen_art
        cv.setNumThreads(1)

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='circus-art-pack-')
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        self.args = SimpleNamespace(originals=root/'originals', outpaints=root/'outpaints',
                                    work=root/'work', output=root/'packed', restored=True,
                                    rooms=['CIRCUS'], cjxl=Path('cjxl'), djxl=Path('djxl'))
        self.picture = np.full((1080, 1920, 3), 173, dtype=np.uint8)
        self.picture[:768, 448:1472] = [13, 53, 101]
        self.picture[400, 900] = [21, 43, 65]

    def test_restored_interior_and_intro_omit_native_center_inputs(self):
        def image(path):
            if path.parent == self.args.outpaints:
                return self.picture
            self.assertEqual(path.parent, self.args.originals)
            return np.full((768, 1024, 3), 71, dtype=np.uint8)

        cases = [(True, 'CIRCUS', [('CIRCUS', None), ('CIRCUSN', None)]),
                 (False, 'CIRCUS', [('CIRCUS', 'CIRCUS'), ('CIRCUSN', 'CIRCUSN')]),
                 (True, 'CIRCUSTRN', [('CIRCUSTRN', None)])]
        for restored, room, expected in cases:
            with self.subTest(restored=restored, room=room):
                self.args.restored = restored
                self.args.rooms = [room]
                with patch.object(self.packer, 'image', side_effect=image) as read:
                    prepared = self.packer.prepared_inputs(self.args)
                prefix = 'wide-p4-' if restored else 'wide-'
                self.assertEqual(prepared, [(self.args.outpaints/(key+'.png'),
                                            self.args.originals/(original+'.png') if original else None,
                                            prefix+key.lower()+'.jxl') for key, original in expected])
                self.assertEqual(read.call_count, sum(1+bool(original) for _, original in expected))

    def test_interior_and_intro_pack_every_prepared_pixel_without_center_masking(self):
        self.args.rooms = ['CIRCUS', 'CIRCUSTRN']
        read_image = self.packer.image
        before = self.picture.copy()
        encoded = []

        def image(path):
            if path.parent == self.args.outpaints:
                return self.picture
            self.assertNotEqual(path.parent, self.args.originals)
            return read_image(path)

        def codec(command, *, check):
            self.assertTrue(check)
            self.assertIn('--num_threads=1', command)
            if command[0] == 'cjxl':
                self.assertEqual(command[3:7], ['-d', '0', '-e', '7'])
                shipping = cv.imread(command[1], cv.IMREAD_UNCHANGED)
                self.assertEqual(shipping.shape, (1080, 1920, 3))
                self.assertTrue(np.array_equal(shipping, before))
                encoded.append(Path(command[2]).name)
            else:
                self.assertEqual(command[0], 'djxl')
            # Carry PNG bytes through the codec boundary to test packing and
            # reconstruction without claiming JPEG XL or visual acceptance.
            shutil.copyfile(command[1], command[2])

        with patch.object(self.packer, 'image', side_effect=image):
            with patch.object(self.packer.subprocess, 'run', side_effect=codec) as run:
                with redirect_stdout(io.StringIO()):
                    self.packer.pack(self.args)
        self.assertEqual(run.call_count, 6)
        self.assertEqual(encoded, ['wide-p4-circus.jxl', 'wide-p4-circusn.jxl', 'wide-p4-circustrn.jxl'])
        self.assertEqual(sorted(path.name for path in self.args.output.iterdir()), encoded)
        self.assertEqual(list(self.args.work.iterdir()), [])
        np.testing.assert_array_equal(self.picture, before)


if __name__ == '__main__':
    unittest.main()
