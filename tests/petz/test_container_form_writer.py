"""The browser's form writer (web/petz/native-application-jxl.js writeNativeApplicationJxl, which packs a player's
breed file or playscene: web/petz/browser-container-form.js) writes byte for byte what the bundle's writer
(tools/petz/bundle_jxl.py form) writes for the same places and packages. The packages are opaque bytes here: neither
writer looks inside one. Needs Node.js, no original asset."""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

from tools.petz import bundle_jxl

MODULE = Path(__file__).resolve().parents[2] / "web" / "petz" / "native-application-jxl.js"
SCRIPT = """
import {writeNativeApplicationJxl} from %s;
let text='';for await(const chunk of process.stdin)text+=chunk;
const {data,places,packages}=JSON.parse(text),bytes=hex=>Uint8Array.from(Buffer.from(hex,'hex')),made=packages.map(bytes);
const form=writeNativeApplicationJxl(bytes(data),places.map(([offset,length,index,kind])=>({offset,length,package:made[index],kind})));
process.stdout.write(Buffer.from(form).toString('hex'));
"""


def browser_form(data: bytes, places: list, packages: list) -> bytes:
    """places: [(offset, length, index of its package, kind)]."""
    job = json.dumps({"data": data.hex(), "places": places, "packages": [made.hex() for made in packages]})
    done = subprocess.run([shutil.which("node"), "--input-type=module", "-e", SCRIPT % json.dumps(MODULE.as_uri())],
                          input=job, capture_output=True, text=True, check=True)
    return bytes.fromhex(done.stdout)


@unittest.skipUnless(shutil.which("node"), "needs Node.js")
class ContainerFormWriterTests(unittest.TestCase):
    def both(self, data, places, packages):
        converted = {str(index): (kind, packages[index]) for _, _, index, kind in places}
        written = bundle_jxl.form(data, [(offset, length, str(index)) for offset, length, index, _ in places], {}, converted)
        self.assertEqual(browser_form(data, places, packages), written)
        return written

    def test_the_two_writers_agree(self):
        data = bytes((i * 37 + 11) & 255 for i in range(5000))
        packages = [bytes((i * 5 + 1) & 255 for i in range(300)), b"PZSF" + bytes(range(40)), bytes(64)]
        pictures = self.both(data, [(100, 900, 0, 0), (1500, 20, 2, 0), (3000, 900, 0, 0)], packages)
        self.assertEqual(pictures[:16], b"PZJF\x01\0\0\0\x03\0\0\0\x02\0\0\0", "pictures only: version 1, two packages for three places")
        mixed = self.both(data, [(0, 10, 2, 0), (100, 900, 0, 0), (1000, 44, 1, 2), (4956, 44, 1, 2)], packages)
        self.assertEqual(mixed[:16], b"PZJF\x02\0\0\0\x04\0\0\0\x03\0\0\0", "a sound: version 2, with a kind byte a package")
        self.assertEqual(mixed[16 + 12 * 4 + 4 * 3:][:3], bytes((0, 0, 2)))
        self.assertEqual(len(mixed), 16 + 12 * 4 + 4 * 3 + 3 + (5000 - 998) + 64 + 300 + 44)


if __name__ == "__main__":
    unittest.main()
