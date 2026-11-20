"""RTTI facts behind castNativeStartupArea's Host -> Area cast.

Clip4a83a0 (and RunUpdate4a76c3 and the startup world references) call
__RTDynamicCast(host, 0, Host 63bf30, Area 643c98, 0) on AlpoSprite+3b64. The
cast reads the Host vtable's complete-object locator, so it succeeds exactly
when that class derives from Area. Over Petz 5.exe and every Resource module,
every class deriving from Host is one of three shapes: an Area class with its
Host at +0, the bare Host (table 5b6930), or an AlpoSprite class, never an
Area, with its Host at +3430 (+3450 for the garment classes, whose ToySprite
is at +20). The port's rule (an AlpoSprite Host displacement casts to null)
rests on that."""
from array import array
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))


def host_classes(path):
    """{class: (bases, Host mdisp, Host pdisp, [(vtable va, COL offset)])} for every COL whose class derives from Host."""
    pe = pefile.PE(str(path), fast_load=True)
    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    u32 = lambda rva: struct.unpack_from('<I', image, rva)[0]
    i32 = lambda rva: struct.unpack_from('<i', image, rva)[0]

    def name(va):
        rva = va - base
        if not 0 <= rva < len(image) - 12 or image[rva + 8:rva + 12] != b'.?AV':
            return None
        return image[rva + 12:image.index(b'\0', rva + 8) - 2].decode('latin1')

    descriptors, at = set(), image.find(b'.?AV')
    while at >= 0:
        descriptors.add(at - 8 + base)
        at = image.find(b'.?AV', at + 4)
    words = []
    for section in pe.sections:
        if section.Characteristics & 0x20000000:
            continue
        data = image[section.VirtualAddress:section.VirtualAddress + section.Misc_VirtualSize]
        words.append((section.VirtualAddress, array('I', data[:len(data) // 4 * 4])))
    locators = {}
    for start, values in words:
        for i, value in enumerate(values):
            if value in descriptors and i >= 3 and values[i - 3] == 0:
                locators[start + 4 * i - 12 + base] = value
    result = {}
    for start, values in words:
        for i, value in enumerate(values):
            if value not in locators:
                continue
            col = value - base
            hierarchy = u32(col + 16) - base
            if not 0 <= hierarchy < len(image) - 16:
                continue  # a base class descriptor, not a locator
            count, array_rva = u32(hierarchy + 8), u32(hierarchy + 12) - base
            if count > 64 or not 0 <= array_rva < len(image) - 4 * count:
                continue
            bases = []
            for n in range(count):
                bcd = u32(array_rva + 4 * n) - base
                bases.append((name(u32(bcd)), i32(bcd + 8), i32(bcd + 12)))
            if 'Host' not in [b[0] for b in bases]:
                continue
            host = next(b for b in bases if b[0] == 'Host')
            entry = result.setdefault(name(locators[value]), ([b[0] for b in bases], host[1], host[2], [], {b[0]: b[1] for b in bases}))
            entry[3].append((start + 4 * i + 4 + base, u32(col + 4)))
    return result


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeStartupAreaHostRttiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'), fast_load=True)
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        cls.modules = {'EXE': host_classes(GAME / 'Petz 5.exe')}
        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                cls.modules[f'{folder}/{path.name}'] = host_classes(path)

    def test_clip_casts_its_host_from_host_to_area(self):
        read = lambda address, n: self.exe.get_data(address - 0x400000, n)
        self.assertEqual(read(0x63bf30 + 8, 11), b'.?AVHost@@\0')
        self.assertEqual(read(0x643c98 + 8, 11), b'.?AVArea@@\0')
        code = [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(read(0x4a83b9, 34), 0x4a83b9)]
        self.assertEqual(code, [('mov', 'eax, dword ptr [esi + 0x3b64]'), ('test', 'eax, eax'), ('je', '0x4a85d6'),
            ('push', '0'), ('push', '0x643c98'), ('push', '0x63bf30'), ('push', '0'), ('push', 'eax'), ('call', '0x59430c')])

    def test_every_host_class_is_an_area_the_bare_host_or_a_non_area_alpo_sprite(self):
        areas, sprites, bare = {}, 0, []
        for module, classes in self.modules.items():
            for name, (bases, mdisp, pdisp, tables, _) in classes.items():
                self.assertEqual(pdisp, -1, (module, name))  # Host is never a virtual base
                if 'Area' in bases:
                    self.assertNotIn('AlpoSprite', bases, (module, name))
                    self.assertEqual(mdisp, 0, (module, name))
                    areas.setdefault(module, set()).update((name, hex(va)) for va, offset in tables if offset == 0)
                elif 'AlpoSprite' in bases:
                    self.assertIn(mdisp, (0x3430, 0x3450), (module, name))
                    self.assertEqual(mdisp == 0x3450, 'Clot' in bases, (module, name))  # Clot first, then ToySprite at +20
                    sprites += 1
                else:
                    bare.append((module, name, sorted(hex(va) for va, offset in tables if offset == mdisp)))
        self.assertEqual(bare, [('EXE', 'Host', ['0x5b6930'])])
        self.assertEqual(sprites, 612)
        self.assertEqual(areas['EXE'], {('Area', '0x5b590c'), ('DownloadArea', '0x5b5a7c'), ('TransitionArea', '0x5b5bec'),
            ('Area_ScreenSaver', '0x5b5d84'), ('Area_Transitory', '0x5b5ec0'), ('Area_Fullscreen', '0x5b7b10'), ('Area_Crib', '0x5b7c54')})
        modules = {module: names for module, names in areas.items() if module != 'EXE'}
        self.assertEqual(len(modules), 16)
        self.assertTrue(all(module.startswith('Area/') and len(names) == 1 for module, names in modules.items()))
        self.assertEqual(sum(len(names) for names in areas.values()), 23)

    def test_host_to_alpo_sprite_finds_the_sprite_3430_before_its_host(self):
        # AlpoSprite::Dirty 4207b0 casts +3b64 from Host 63bf30 to AlpoSprite 63bfb0; so do the
        # scene-membership Host notifications and castNativeStartupAlpoSprite.
        read = lambda address, n: self.exe.get_data(address - 0x400000, n)
        self.assertEqual(read(0x63bfb0 + 8, 17), b'.?AVAlpoSprite@@\0')
        code = [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(read(0x4207b3, 30), 0x4207b3)]
        self.assertEqual(code[:8], [('mov', 'eax, dword ptr [esi + 0x3b64]'), ('test', 'eax, eax'), ('je', '0x420812'),
            ('push', '0'), ('push', '0x63bfb0'), ('push', '0x63bf30'), ('push', '0'), ('push', 'eax')])
        # Every AlpoSprite class has AlpoSprite exactly 0x3430 before its Host (at +0, or at +20 behind a
        # garment's Clot), so the cast returns host - 0x3430 whatever the class.
        count = 0
        for module, classes in self.modules.items():
            for name, (bases, mdisp, pdisp, tables, displacements) in classes.items():
                if 'AlpoSprite' in bases:
                    self.assertEqual(mdisp - displacements['AlpoSprite'], 0x3430, (module, name))
                    count += 1
        self.assertEqual(count, 612)


if __name__ == '__main__':
    unittest.main()
