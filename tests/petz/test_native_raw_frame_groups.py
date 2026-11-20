import os
from pathlib import Path
from hashlib import sha256
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativeRawFrameGroupsEvidence(unittest.TestCase):
    def test_inline_constructor_memory_virtuals_and_cache_ownership(self):
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for start,end,digest in [(5856448, 5856459, 'e91e4b425f3ace3df6060b82712678e7f792078a5ec2aa2b89386c95f4011428'), (4530324, 4530420, '37681cd2fc8249a0b5ea0e2c5da4f80751fb887a717b4f6f408b51a9bfc52020'), (4528016, 4528045, 'fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889'), (4528048, 4528106, 'f5c04262a0d1917dee6884f2e07e312c3fdc8c11318ca63a8b10f2c540950a8a'), (4528112, 4528290, '7eca9f28d7df2ded781005923ce3aba92423e4b4799f9272ff60b0a4c85f9466'), (4528304, 4528347, '2050713658ce061be58c5d4c5daea48433aee881969e1fdd7246f4e49b7ccd8a'), (4528352, 4528383, 'bd7afcb247ec4e04136c0b401e4fafdb38dc57124706d80246e00b77a0755e4e'), (4528384, 4528491, '2de7810501e3ace8b171e26291a74924e70aa388329ef0d8102bed74d48497f2'), (5936308, 5936336, 'bf71d192039e3ba8e4a0bcfd5044b3821bbf2831a07ff81b90da9b6aa0c5fcff')]:
            with self.subTest(address=hex(start)):
                offset=pe.rva_offset(start-0x400000,end-start)
                self.assertEqual(sha256(pe.data[offset:offset+end-start]).hexdigest(),digest)
