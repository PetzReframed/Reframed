"""Read-only evidence for the Editor's bitmap loading and embedding (web/native-editor-media.js):
Browse 10013cb0, the interaction's Sprite_BMP, the backdrop row of the saved playscene, XMemory::StreamOut
and XDrawPort::XFrameRect."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
IB = 0x10000000
EDITOR = [
    (0x10013cb0, 0x769, '319599d95e98eaef4b2d1b6c7f80e85a43133c4b8dab35fa4bc0f12e9bf8d760'),  # Browse
    (0x10009030, 0x21a, 'ca42b9a4f34e227f00527cdca7d9b71f441974796fe84f1d1690ef88bb58ce62'),  # Sprite_BMP constructor
    (0x10009250, 0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # GetClassID
    (0x10009260, 0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +1e4
    (0x10009270, 0x2e, '233aa3f0a5779558ce17c948ce5cff96a26b7bf981ef6e29e31aaa9fca1ecf58'),  # Show +2e0
    (0x100092a0, 0xe, '9486fdce64d3d2a0a69ffbdc2a97f6dc36e1d3f40a55418832dc3a8e035ca41a'),  # Hide +2e4
    (0x100092b0, 0x29, '9a5cc185e61a59ca0239d3d10b4c7978cf3dd8735ab7005baf1ad6d1d1bcc104'),  # deleting destructor
    (0x100092e0, 0x11f, 'c13cb362710d6c3a6fec138e3c9362ceba170947ea58cab4eaf1e8b88c80532e'),  # destructor
    (0x10009410, 0x24e, 'f4e51ae479d4d55353256ff81f674415966bd597afc21509c28446635bb53581'),  # Load
    (0x10009660, 0x306, '040a74e9859ff273773317adda20d371466f1fddbc98717bf30ce07157c5dd79'),  # StreamIn
    (0x10009970, 0x1bb, '132b99ba312e023cebeded568a0cfa7e66701f5b17a9887198a1b676e4c184a1'),  # StreamOut
    (0x10009c90, 0x149, '9dc76dbfe4ed66e4c5b71ad05ef748b50e102e205f960a70d9cd781535fe2533'),  # image rectangle reset
    (0x10009de0, 0x80, '168b9cf52afba8e7689398544b3d1a333fcabe9c6ac77fb1a0e32c8c8d2c9807'),  # press activation
    (0x10009e70, 0x185, '0f41da2432e6b4c1484f14ca7d9f09d8169c6da0188970aad2dd92aebb35a702'),  # frame step
    (0x1000a000, 0x238, '3c15e68b2092099205190b2d74a056eba0f6e29ba411f5d60675132567bc6ddc'),  # Host RunUpdate
    (0x1000a240, 0x1fb, '1d555ff28334fa748ccaff7ba2bd9e498a9e72ae864582dd2324ed4ef4a1401d'),  # Draw
    (0x1000d0b0, 0x81, '180ff7848b2cdd90af37c6e63a2696b584abccc2750c45a75417d77cf0a7ffd0'),  # backdrop row
    (0x10017ca0, 0x2d, '3e5342bab672594715d114877448888fe0a91863607407e2c0aa92e0c50a7d3a'),  # rect inset
    (0x10017d60, 0x48, 'd66bb980308d7f5c7d894d8faf0a66eff19c99ef524e7389ddb343272ae78ad2'),  # rect union
    (0x10017db0, 0x4a, 'fc43104aa84c148c77547f9c26b656537c3491734844e772df9f3c337d37b74e'),  # rect intersects
    (0x10018b80, 0xb7, '9a1585a26be2027a2750fad07be9d5c7b5744c5d5d1572c4cba95c07a656eae9'),  # pfvector<mystring> operator=
    (0x10008d90, 0xb2, '51f1c56bb5a9e08a240e0c0067d717b1a5c72b91f4a2d3159ec111ae1d8b34dc'),  # Interaction UpdateBMP
    (0x10008e50, 0x67, '22097d01acfb055efbd3637fbcf8028c6ba36f6e6a181f08f9d90ccd141a3ef9'),  # Interaction OKToDrag
    (0x10008ec0, 0x10c, 'f2d2fb94363126a45bb138e573ffc4c9053bfe1fc2f73d19587081f3df2329a0'),  # Interaction ShowSprite
    (0x10008fd0, 0x5c, 'aa6aa77de192ded45de050172e137f97df17589bfdf1adb55971833a08d48dfd'),  # Interaction HideSprite
    (0x10008ab0, 0x29, '16cbb17a6ec781aef0f7083ef5807f0bb663d4e6b4920332c017ecaf5a1c1ff3'),  # Interaction SetDirty
]
EXE = [
    (0x442820, 0xac, 'd9846522db6d1f6bb5b06ea2c1396e24a8220d2da3c6bb85acd96f3ccaeffe10'),  # XMemory::StreamOut
    (0x43ed40, 0x24e, '5682134fc7d1ab4b6a020625c2f685900d4c04a27d45f0692490231b3e7f4d95'),  # XDrawPort::XFrameRect
    (0x439490, 0x8a, '38966487a0b90809a2b95462aabdcca4fbbe6bb7257d209e32aeee8ec4af1563'),  # Petz5Filmstrip::GetBounds head
]


class EditorMediaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def u32(self, va):
        return struct.unpack('<I', self.pe.get_data(va - IB, 4))[0]

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))
        for va, size, digest in EXE:
            self.assertEqual(sha256(self.exe.get_data(va - 0x400000, size)).hexdigest(), digest, hex(va))

    def test_sprite_bmp_tables(self):
        # Root 1ff98: its own slots; the rest are jmp thunks to the exe's AlpoSprite bodies.
        own = {0: 0x100092b0, 0x74: 0x1000a240, 0x188: 0x10009250, 0x1e4: 0x10009260, 0x2d8: 0x10009660, 0x2dc: 0x10009970, 0x2e0: 0x10009270, 0x2e4: 0x100092a0}
        for slot, va in own.items():
            self.assertEqual(self.u32(0x1001ff98 + slot), va, hex(slot))
        # Host 1ff64: RunClicks thunk 10009e60 (AlpoSprite 4a7070), RunAlways thunk, RunUpdate 1000a000.
        self.assertEqual([self.u32(0x1001ff64 + k) for k in (0, 8)], [0x10009e60, 0x1000a000])
        self.assertEqual(self.pe.get_data(0x9e60, 2), b'\xff\x25')
        # vbtables 20288/20280: the XSmartObject base at +130+0x3b70 = +3ca0, the Host's at +0x86c.
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x20288, 8)), (-0x130, 0x3b70))
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x20280, 8)), (-4, 0x86c))
        # The Editor's Petz5Filmstrip subclass 1f130 deletes through 100056d0 (~Petz5Filmstrip, PetzDelete).
        self.assertEqual(self.u32(0x1001f130), 0x100056d0)
        self.assertEqual(self.pe.get_data(0x9250, 5), b'\x66\xb8\xd1\x00\xc3')  # mov ax, 0xd1; ret
        # The constructor's literals: allocation 0x3cac at its callers, rate 0x32, step 1, counter -1, "BMP Sprite".
        self.assertEqual(self.pe.get_data(0x24b4c, 11), b'BMP Sprite\x00')
        body = self.ins(0x10009030, 0x21a)
        for row in [('mov', 'dword ptr [esi + 0x3c7c], 0x32'), ('mov', 'dword ptr [esi + 0x3c84], 1'), ('mov', 'dword ptr [esi + 0x3c98], 0xffffffff'), ('mov', 'dword ptr [esi + 0x3b6c], 0xfffea070')]:
            self.assertIn(row, body)

    def test_browse_tables_and_literals(self):
        # Page - 1 through the byte table 10014430: page 1 backdrop, 14 path, 15 interaction, 18 icon, others the default.
        table = self.pe.get_data(0x14430, 0x12)
        targets = struct.unpack('<5I', self.pe.get_data(0x1441c, 20))
        self.assertEqual({p: targets[table[p - 1]] for p in (1, 14, 15, 18, 2)}, {1: 0x10013e72, 14: 0x10013ebf, 15: 0x10013e90, 18: 0x10013e81, 2: 0x10013f45})
        table = self.pe.get_data(0x14458, 0x12)
        targets = struct.unpack('<5I', self.pe.get_data(0x14444, 20))
        self.assertEqual({p: targets[table[p - 1]] for p in (1, 14, 15, 18, 2)}, {1: 0x100140b8, 14: 0x100142c2, 15: 0x1001420d, 18: 0x100141d1, 2: 0x100143c6})
        self.assertEqual(self.pe.get_data(0x24e54, 10), b'\x00*.bmp;\x00\x00\x00')
        self.assertEqual(self.pe.get_data(0x24e38, 28), b'.\\resource\\Playscene Editor\x00')
        self.assertEqual(self.pe.get_data(0x24e28, 2), b'\\\x00')
        body = self.ins(0x10013cb0, 0x769)
        for row in [('mov', 'dword ptr [esp + 0x48], 0x200'), ('mov', 'dword ptr [esp + 0x70], 0xfa'), ('mov', 'dword ptr [esp + 0x6c], 0x100170c0'),
                    ('mov', 'dword ptr [esp + 0x5c], 0x8186e'), ('mov', 'dword ptr [esp + 0x5c], 0x81a6e'), ('push', '0x2046'), ('push', '0x2047'), ('push', '0x2050'), ('push', '0x2051'), ('push', '0x2052')]:
            self.assertIn(row, body)

    def test_xmemory_streamout_signature(self):
        self.assertEqual(struct.unpack('<I', self.exe.get_data(0x5a8ba4 - 0x400000, 4))[0], 0x15aa7)


if __name__ == '__main__':
    unittest.main()
