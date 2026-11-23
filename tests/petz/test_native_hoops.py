"""Data-only evidence for complete Sprite_Hoop and Gold/Silver Hoop modules."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_toy_inventory import INVENTORY


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class HoopEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, pe, va, size, base=0x400000):
        return {i.address: (i.mnemonic, i.op_str) for i in self.md.disasm(pe.get_data(va-base, size), va)}

    def test_complete_class_bodies_constructor_and_destructor(self):
        for va, size, digest in [
            (0x49c320,212,'96f63942551bbe0af8af24e1d699a6cdbca92fa3922696362137a61c7b460af8'),
            (0x49c400,41,'30cc73e5d14187c328385d7c1f2d418c8fd1ceadb51944a6d68e5854536acbe7'),
            (0x49c430,140,'563fd3cfe66240d5dedc1e439676a4832b81a1c83bcbc372e3369bfa63a42171'),
            (0x49c4c0,22,'498498f91b5d7ea565b8a2453d66b4851bf998f026ca04eaa2c5b5fe3f104552'),
            (0x49c4e0,135,'864e6a82c4b7025d7e436d1dbb4216ee86e9ba581db610ac9a45d741edbd4fe7'),
            (0x49c570,48,'f0d12d78323aeeb758a9d1c0e79a834cf7d3d31d52b08c0d40ac83a2d4f915ab'),
            (0x58bd00,28,'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b')]:
            self.assertEqual(sha256(self.exe.get_data(va-0x400000,size)).hexdigest(),digest,hex(va))
        ctor = self.asm(self.exe,0x49c320,212)
        for op in [('call','0x4eb7d0'),('lea','eax, [esi + 0x3c68]'),('mov','byte ptr [esi + 0x366a], bl'),('mov','dword ptr [esi + 0x366c], 5')]:
            self.assertIn(op,ctor.values())
        self.assertFalse(any('0x3c64' in op[1] for op in ctor.values()))
        dtor = self.asm(self.exe,0x49c400,41)
        self.assertEqual(dtor[0x49c403],('call','0x49c430'))
        self.assertEqual(dtor[0x49c408],('lea','ecx, [esi + 0x3c68]'))
        self.assertEqual(dtor[0x49c40e],('call','0x4058d0'))

    def test_update_copies_live_group_after_base_refresh_and_drop_checks_pet_low_byte(self):
        update = self.asm(self.exe,0x49c4e0,135)
        for address, op in {
            0x49c4e0:('sub','esp, 0x100'),0x49c4ec:('call','0x58bd00'),
            0x49c4f1:('mov','edi, dword ptr [ebp + 0x7f4]'),0x49c51f:('mov','esi, 0x645400'),
            0x49c557:('mov','byte ptr [ebp + 0x237], al')}.items():
            self.assertEqual(update[address],op)
        base = self.asm(self.exe,0x58bd00,28)
        self.assertEqual(base[0x58bd03],('call','0x4a7670'))
        self.assertEqual(base[0x58bd14],('call','dword ptr [eax + 0x1f8]'))
        drop = self.asm(self.exe,0x49c570,48)
        for address, op in {0x49c573:('mov','eax, dword ptr [esi + 0x3c48]'),
            0x49c579:('mov','edx, dword ptr [esi]'),0x49c57c:('call','dword ptr [edx + 0x26c]'),
            0x49c582:('test','al, al'),0x49c584:('mov','eax, 0x6453f4'),
            0x49c597:('call','0x4ebb50')}.items():self.assertEqual(drop[address],op)
        self.assertEqual(self.exe.get_data(0x245400,9),b'DroppedA\0')
        self.assertEqual(self.exe.get_data(0x2453f4,9),b'RestingA\0')

    def test_both_full_module_tables_properties_resources_and_ownership(self):
        for color in ['Gold','Silver']:
            container=f'Toyz/{color} Hoop.toy';source=self.assets.pe(self.assets.resource_root/container)
            pin=next(row for row in INVENTORY if row['container']==container)
            self.assertEqual(sha256(source.data).hexdigest(),pin['sha256'])
            self.assertEqual(len(source.resources),len(pin['resources']))
            pe=pefile.PE(data=source.data)
            imports={i.address:self.exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
            def resolve(rva):
                address=struct.unpack('<I',pe.get_data(rva,4))[0];body=pe.get_data(address-0x10000000,6)
                return imports[struct.unpack('<I',body[2:])[0]] if body[:2]==b'\xff\x25' else address
            for slot in range(0,0x2ec,4):
                expected={0:0x100011d0,0x2e4:0x100012a0}.get(slot,struct.unpack('<I',self.exe.get_data(0x1b03b8+slot,4))[0])
                self.assertEqual(resolve(0x2490+slot),expected,(color,hex(slot)))
            self.assertEqual([resolve(0x245c+slot) for slot in [0,4,8]],[0x4a7070,0x4a7500,0x49c4e0])
            self.assertEqual(struct.unpack('<4i',pe.get_data(0x277c,16)),(-4,0x834,-0x130,0x3b38))
            for rva,size,digest in [
                (0x1110,179,'dd6e4296717f201a69fb575e971612717dd8183031c684976d92ea04ec57c16f'),
                (0x11d0,43,'89c561b960215ea0091f80845d7d04df08c93be52338601e00fdb97ac94a5781'),
                (0x1200,148,'d4098cf6f3e6f83d9c2761af57e2f8b46022ea03ce44a99a5c557ca1a1a42af7'),
                (0x12a0,137,'2b6c08e6d85626a894284cf8d3411b06283682e1423b75eb49654957b6f912cc'),
                (0x1360,260,'0bc401006967fa5ef5069a44c40be39eae03c6496b63e96953d7fade5aa208d4')]:
                self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
            init=self.asm(pe,0x100012a0,137,0x10000000)
            self.assertEqual([op for op in init.values() if op[0]=='push' and op[1] not in ['esi','edi','ebx','edx']],
                             [('push',n)for n in ['0x28','2','4','6','8','7','0x64','8','9','0xa']])
            self.assertEqual(init[0x100012e3],('mov','edi, dword ptr [0x10002010]'))
            self.assertEqual(sum(op==('call','edi')for op in init.values()),2)
            self.assertEqual(init[0x100012e9],('mov','ebx, dword ptr [esi]'))
            self.assertEqual(init[0x10001306],('mov','ebx, dword ptr [esi]'))


if __name__=='__main__':unittest.main()
