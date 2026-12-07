"""Snow room and travel-scene input selection, without encoding artwork."""
from pathlib import Path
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
class SnowPackingTests(unittest.TestCase):
    def test_restored_snow_states_pack_whole_and_stock_snow_retains_its_native_inputs(self):
        from tools.petz import pack_widescreen_art as packer
        cv.setNumThreads(1)
        with tempfile.TemporaryDirectory(prefix='snow-art-pack-') as temporary:
            root = Path(temporary)
            args = SimpleNamespace(originals=root/'originals', outpaints=root/'outpaints',
                                   work=root/'work', output=root/'packed', restored=True,
                                   rooms=['SNOWSCENE', 'SNOWSCENETRN'])
            picture = np.full((1080, 1920, 3), 173, dtype=np.uint8)
            picture[:768, 448:1472] = [13, 53, 101]
            original = np.full((768, 1024, 3), 71, dtype=np.uint8)
            native_reads = []

            def image(path):
                if path.parent == args.outpaints:
                    return picture
                self.assertEqual(path.parent, args.originals)
                native_reads.append(path.name)
                return original

            with patch.object(packer, 'image', side_effect=image):
                with patch.object(packer, 'publish') as publish:
                    packer.pack(args)
                self.assertEqual(native_reads, [])
                self.assertEqual([call.args[2] for call in publish.call_args_list],
                                 ['wide-p4-snowscene.jxl', 'wide-p4-snowscenen.jxl',
                                  'wide-p4-snowscenetrn.jxl'])
                for call in publish.call_args_list:
                    self.assertIs(call.args[0], picture)
                    self.assertIsNone(call.args[1])
                    self.assertIs(call.args[3], args)
                args.restored = False
                args.rooms = ['SNOWSCENE']
                inputs = packer.prepared_inputs(args)
            self.assertEqual(native_reads, ['SNOWSCENE.png', 'SNOWSCENEN.png'])
            self.assertEqual([entry[1] for entry in inputs],
                             [args.originals/'SNOWSCENE.png', args.originals/'SNOWSCENEN.png'])
            for _, _, name in inputs:
                self.assertEqual(packer.native_center_size(name), (1024, 766))


if __name__ == '__main__':
    unittest.main()
