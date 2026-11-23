"""Pig.dog's own Pet +7b4 (EventDisciplineToy override, 10002a30..10002bd9).

Byte evidence for web/petz/native-pet-discipline.js: Pig's root table (RVA 0x8e94)
slot +7b4 holds 10002a30, whose body passes other events to the imported
PetSprite::EventDisciplineToy (501de0, ordinal 3555) and for event 14 pauses,
adds goal 92 at priority 100 without +8ac or +79c, and copies banner row 14
(+1f80 of Get_g_BannerSprite's +3650) where 501de0 copies row 15 (+21c0).
"""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

PIG = Path(os.environ.get("PETZ_GAME_DIR", "")) / "Resource" / "Dogz" / "Pig.dog"
EXE = Path(os.environ.get("PETZ_GAME_DIR", "")) / "Petz 5.exe"


@unittest.skipUnless(PIG.is_file() and EXE.is_file(), "Petz 5 install required")
class PigSprayReaction(unittest.TestCase):
    def test_pig_root_table_slot_and_body(self):
        pe = pefile.PE(str(PIG)); base = pe.OPTIONAL_HEADER.ImageBase; image = pe.get_memory_mapped_image()
        self.assertEqual(sha256(PIG.read_bytes()).hexdigest(), "be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8")
        self.assertEqual(struct.unpack_from('<I', image, 0x8e94 + 0x7b4)[0], base + 0x2a30)
        exe = pefile.PE(str(EXE)); exports = {e.ordinal: e.name.decode() for e in exe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        imports = {i.address: exports.get(i.ordinal) for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        body = [(i.mnemonic, i.op_str) for i in md.disasm(image[0x2a30:0x2bdc], base + 0x2a30)]
        text = '\n'.join(f'{m} {o}' for m, o in body)
        self.assertEqual(body[-1], ('ret', '8'))
        self.assertIn('cmp dword ptr [edi + 4], 0xe', text)
        self.assertEqual(imports[0x10008ab0], '?EventDisciplineToy@PetSprite@@UAEXAAVEventToken@@H@Z')
        self.assertEqual(imports[0x10008aac], '??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z')
        self.assertEqual(imports[0x10008a98], '?Get_g_BannerSprite@@YAPAVBannerSprite@@XZ')
        self.assertEqual(imports[0x10008a94], '?s_BEvent@BannerAble@@2UBanner@@A')
        for needle in ('push 0x29a\npush 0x32', 'call dword ptr [edx + 0x3a0]', 'push 0x1d9', 'push 0x64\npush 0x5c',
                       'mov ecx, dword ptr [esi + 0x3d50]', 'call dword ptr [edx + 0x10]', 'mov esi, dword ptr [eax + 0x3650]',
                       'add esi, 0x1f80', 'mov ecx, 0x90', 'rep movsd dword ptr es:[edi], dword ptr [esi]'):
            self.assertIn(needle, text)
        # No HandleDisciplined (+8ac) and no HandleOnLedge (+79c), unlike 501de0.
        self.assertNotIn('0x8ac', text); self.assertNotIn('0x79c', text)

    def test_shared_body_copies_row_15_and_punishes(self):
        pe = pefile.PE(str(EXE)); base = pe.OPTIONAL_HEADER.ImageBase; image = pe.get_memory_mapped_image()
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        text = '\n'.join(f'{i.mnemonic} {i.op_str}' for i in md.disasm(image[0x501de0 - base:0x501f4b - base], 0x501de0))
        self.assertIn('0x8ac', text); self.assertIn('0x79c', text); self.assertIn('0x21c0', text)

    def test_port_branches_on_the_pig_module(self):
        source = (Path(__file__).parents[2] / 'web' / 'petz' / 'native-pet-discipline.js').read_text(encoding='utf-8')
        self.assertIn("const pig=getNativeBreedVtableEvidence(actor?.execution?.field0)?.name==='Pig.dog';", source)
        self.assertIn("if(!pig){child(actor,0x8ac,event.field8.fieldc,event.field18.fieldc,0);", source)
        self.assertIn("bytes(banner,pig?0x1f80:0x21c0,576)", source)


if __name__ == '__main__':
    unittest.main()
