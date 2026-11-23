"""Original slots behind the reported Vacuum-on-seeds and moving-a-clock game stops.

The held Vacuum (P4 module) calls +6c SetShouldIBeDeleted(1) on each toy of an
accepted type under its nozzle. Every seed, seed box, Cheese crumb, feather, Snowballz and dug
dirt table holds AlpoSprite::SetShouldIBeDeleted there: ordinal 6251 in each module (resolved
against the engine the module was built for) or the EXE table itself.
The Cuckoo Clock imports GetHoldPoint/SetHoldPoint, GetPhysical/SetPhysical and
Sprite_Cloc::RunClicksDropped (called from its own +19c, which then clears word +3c7c)."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
EXES = {'5': os.path.join(GAME, 'Petz 5.exe'), '4': os.path.join(os.environ.get('PETZ4_GAME_DIR', ''), 'Petz 4.exe'),
        '3': os.path.join(os.environ.get('PETZ3_GAME_DIR', ''), 'Petz 3.exe')}
ORIGINALS = all(os.environ.get(name) for name in ('PETZ_GAME_DIR', 'PETZ4_GAME_DIR', 'PETZ3_GAME_DIR'))
DELETE = {'5': 0x4a85e0, '4': 0x4a3f40, '3': 0x41e6f0}  # ?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z
# (container, engine, root tables, slot): the P3 table slot +68 is the P5 +6c (root slots from +30 move +4).
DELETED = [(f'Toyz/{n} Seeds.toy', '5', (0x38c0, 0x355c), 0x6c) for n in ('Daisy', 'Tulip', 'Carnation', 'Rose', 'Violet')] + [
    ('Toyz/Exotic Seeds I.toy', '4', (0x3838, 0x3498), 0x6c), ('Toyz/Exotic Seeds II.toy', '4', (0x3838, 0x3498), 0x6c),
    ('Toyz/Sunflower Seeds.toy', '3', (0x3844, 0x34e4), 0x68), ('Toyz/Carrot Seeds.toy', '5', (0x3964, 0x35b8), 0x6c),
    ('Toyz/Cheese.toy', '5', (0x350c,), 0x6c), ('Toyz/Snowballz.toy', '5', (0x4520,), 0x6c)] + [
    (f'Toyz/{n} Feather.toy', '5', (0x248c,), 0x6c) for n in ('Purple', 'Red', 'Blue')] + [
    (f'Toyz/{n}.toy', '5', (0x3870,), 0x6c) for n in ('Beef Treat Box', 'Bone Treat Box', 'Candy Hearts', 'Chicken Treat Box', 'Fish Treat Box', 'Healthy Treat Box')] + [
    (f'Toyz/{n}.toy', '5', (0x3880,), 0x6c) for n in ('Cotton Candy Treat Box', 'Popcorn Treat Box', 'Bacon Treat Box', 'Spider Snacks Box')] + [
    ('Toyz/Olive Treat Dish.toy', '5', (0x3888,), 0x6c)]
EXE_DELETED = (0x5afcc8, 0x5aeec0)  # Sprite_Fthr root, Sprite_Dirt root
CUCKOO = {0x3c: 0x4a8180, 0x40: 0x4a82b0, 0x170: 0x420660, 0x174: 0x420670, 0x204: 0x420920, 0x28: 0x420c10, 0x34: 0x48d490, 0x214: 0x420940}
CLOCK_HOLD = {'Toyz/Art Deco Clock.toy': 0x2490, 'Toyz/School Clock.toy': 0x2490, 'Toyz/Cat Night Light.toy': 0x34d0, 'Toyz/Paw Night Light.toy': 0x34d0, 'Toyz/Bird Feeder.toy': 0x38b0}


@unittest.skipUnless(ORIGINALS, 'Set PETZ_GAME_DIR, PETZ4_GAME_DIR and PETZ3_GAME_DIR for original evidence')
class ReportedToyCrashEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.exports = {}
        for engine, path in EXES.items():
            pe = pefile.PE(path)
            cls.exports[engine] = {e.ordinal: (e.address + pe.OPTIONAL_HEADER.ImageBase, e.name) for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.exe = pefile.PE(EXES['5'])

    def module(self, container):
        return pefile.PE(data=self.assets.pe(self.assets.resource_root / container).data)

    def slot(self, pe, engine, table, slot):
        target = struct.unpack('<I', pe.get_data(table + slot, 4))[0]
        code = pe.get_data(target - BASE, 6)
        if code[:2] != b'\xff\x25':
            return ('module', target)
        thunk = struct.unpack('<I', code[2:])[0]
        ordinal = next(i.ordinal for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address == thunk)
        return ('import', ordinal, self.exports[engine][ordinal][0])

    def test_every_vacuum_target_table_holds_set_should_i_be_deleted(self):
        for container, engine, tables, slot in DELETED:
            pe = self.module(container)
            for table in tables:
                self.assertEqual(self.slot(pe, engine, table, slot), ('import', 6251, DELETE[engine]), (container, hex(table)))
        for engine in DELETE:
            self.assertEqual(self.exports[engine][6251], (DELETE[engine], b'?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z'))
        for table in EXE_DELETED:
            self.assertEqual(struct.unpack('<I', self.exe.get_data(table + 0x6c - 0x400000, 4))[0], DELETE['5'])

    def test_cuckoo_clock_hold_physical_and_drop(self):
        pe = self.module('Toyz/Cuckoo Clock.toy')
        for slot, target in CUCKOO.items():
            self.assertEqual(self.slot(pe, '5', 0x24a0, slot)[2], target, hex(slot))
        self.assertEqual(self.slot(pe, '5', 0x24a0, 0x19c), ('module', 0x10001550))
        body = pe.get_data(0x1550, 0x22)
        self.assertEqual(hashlib.sha256(body).hexdigest(), '406217c43b9d2cfc4fd7bd64431c4d6c7ca3db5617b628c15f646854ce633579')
        asm = [f'{i.mnemonic} {i.op_str}' for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(body, 0x10001550)]
        self.assertEqual(asm[-4:], ['call dword ptr [0x10002378]', 'mov word ptr [esi + 0x3c7c], 0', 'pop esi', 'ret 8'])
        ordinal = next(i.ordinal for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address == 0x10002378)
        self.assertEqual(self.exports['5'][ordinal], (0x495f40, b'?RunClicksDropped@Sprite_Cloc@@UAEXPBD0@Z'))

    def test_other_sprite_cloc_modules_import_get_hold_point(self):
        for container, table in CLOCK_HOLD.items():
            pe = self.module(container)
            self.assertEqual(self.slot(pe, '5', table, 0x3c)[2], 0x4a8180, container)
            own = self.slot(pe, '5', table, 0x40)
            # The clocks import SetHoldPoint; the lights' 100011f0 and the feeder's 10001890 are module bodies.
            self.assertEqual(own, ('import', 6165, 0x4a82b0) if 'Clock' in container else ('module', BASE + (0x1890 if 'Feeder' in container else 0x11f0)), container)


if __name__ == '__main__':
    unittest.main()
