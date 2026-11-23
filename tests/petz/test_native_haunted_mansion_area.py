"""Original Haunted Mansion.env Area_HauntedMansion bytes behind web/native-haunted-mansion-*.js.

Pins the module identity and resource closure (with the five Petz 5 Rez.dll strips), the
bodies the port implements, the root table's own and inherited slots (it ends at +134, so the
mansion never makes a host), the constructor, the regions, the first-visit toys, the hourly
toy lists, RunUpdate's constants, the eight AlpoSprite classes (their tables, sizes, Inits,
groups, layers and offsets) and the code referenced by nothing. The Ghidra cache labels this
module's named methods about 0x1000 above their code; the addresses here are the real ones."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_haunted_mansion_inventory import INVENTORY
from server.petz.native_haunted_mansion_resources import native_haunted_mansion_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x1240: (0x149, '0d55298e1510fb42557c13d0dda7f17b7b2da3fe13a43c71d9b59275d13f47d4'),  # eyes Init
    0x13b0: (0x7e, 'ea02389e7b011ed0061799993bfe9ad077eccc67f9c688002b82bfc8d1e7a824'),  # eyes Host RunUpdate
    0x1430: (0xec, '9747eece12494503c755076608493967fd42de401fa8731f3be82ccb304ab5e0'),  # bat constructor
    0x1570: (0xde, 'd987e50b26e64130ddb7df1ee13d25e6710c6df738e835ae3cb6a3ac494755c1'),  # bat Init
    0x1650: (0x157, 'dfc27ef8b861929df65096f4d4a2cd089895e9325d3f804c3d25f60dcc2057ff'),  # bat Host RunUpdate
    0x17b0: (0x13a, 'b129ea81981be4099b4e74bfa3423b6901188d0bc0ecc8964b59ae34bbcb1cdf'),  # bat Start
    0x1a60: (0x146, '4108764c321dc384f6fe4b0d26544946a8fb2d8944d1147cf9fb0dabe651b887'),  # MrBonez Init (+2dc)
    0x1bb0: (0xd, '3e11e5a837d2163fa0cb8e49aee980ae89736b13ce31902268e74fca4501248f'),  # MrBonez SetVisible (+2d8)
    0x1bc0: (0x27, '95a1a993e6c329616c15427c16664b05961143464b1139984d3266decf5a9612'),  # MrBonez Draw
    0x1bf0: (0xa6, '5bc598701d95b8dae7d5cd5227b69bfef2656ef605979204a231d311f07d7c8c'),  # MrBonez Host RunUpdate
    0x1e10: (0x178, '4fe49526333bd43e24e0df7e007994ebec29fd0520d9894b213603a688a1daa0'),  # drawer Init
    0x1fa0: (0x1d, 'a86d0a5b42a8c942fbeec1d7b74782d8bc06288af01cafe38921302193332977'),  # drawer Host RunUpdate
    0x1fc0: (0x27, 'db6a887fa2607104692d06da5c5e39c4cf03704aefeefc4cad84c14f66e03aa8'),  # drawer Draw
    0x2140: (0x178, '8b868d8104cb66444152bc4188de1b09371d1b5bbff1261cd4acee65488508cb'),  # pendulum Init
    0x22d0: (0xb8, '394a3e1895f7ff16513ccc38ebcd2ab0f573eb695aed6317d80bc00f35a65d11'),  # pendulum Host RunUpdate
    0x24d0: (0xea, '52679a9db42881fadb22e8bab6628a0ca272c3fdedf7064a4913db9adee820a9'),  # hour hand Draw
    0x25c0: (0x146, '1b409437104243abb96ed40b95086e474ae5d9913413026d696df0b7b5d76876'),  # hour hand Init
    0x2710: (0x109, '65879aa7d684d1b5bd66e57126211f3167fc75266fb2df68aebb6992d026a6e7'),  # hour hand Host RunUpdate
    0x2970: (0x178, '04785c4b76085305004cb4c0bf296be13dbb8da8c8411ddde5c6b8f493a0192b'),  # minute hand Init
    0x2af0: (0x90, '05dd465f346c8562d6bcebd67b56528f249dfd4875f4fe188e37329d517a7ab0'),  # minute hand Draw
    0x2b80: (0x82, '1020ce48cd8fbb10663f764ac94766e8d640eb763f3aae1800b6e908e77d6ecc'),  # minute hand Host RunUpdate
    0x2d30: (0xcb, 'da88b1cc8b7616bc2764b1e5a3a08208f9a8db9be237833222ba89d6aa588857'),  # clock destructor body
    0x2e00: (0x396, 'b58fe3dd03df75e4e5ee7005da51122bb84914f30a6915ad1b39da65c0649c65'),  # clock Init
    0x3210: (0xed, '6d2337c306084f9da36694dcc55c1e67877ce577c73e0ff2d2843c4d918157ad'),  # Area constructor
    0x3300: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +cc: mov al,1; ret
    0x3310: (0x1, 'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),  # InitTempAlpo: ret
    0x3320: (0x1, 'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),  # KillTempAlpo: ret
    0x3370: (0xcb, 'b0ceb6b460a3df52c41a2d508c13830850dbf90a1a23d23a488d0bf91c95f8c5'),  # Area destructor
    0x3440: (0x69, '3e7e7b26722479f9a9c884bffaab28f4437d40ded946fdbe22f0867a18cad8ed'),  # RunClicks
    0x34b0: (0x69, 'bb0a5b18e086ba67f6bed23ae53355e26ba1b79b9b37c8be290473bcf2b4c442'),  # RealExitArea
    0x3520: (0x107, 'ef5fbd3eeb6c31912d16745dbe5e8726eb17ce5d1fee0e9c825a996256d79c1d'),  # SetAdjRegion
    0x3650: (0x36c, '5f7a01905755d643fd19a7171c4aa74fb9f60fd9ed3208b66d5330365a20c710'),  # RealGoToArea
    0x39c0: (0x220, '42b1ff29ba69255273bc7a983d43a6d5cb51fe32f9b5e2d282d98e49cbdc1880'),  # RealFillOnce
    0x3be0: (0x253, '900a7502ba8ced211f973ca9be6fda5e7b4427db8d120968535e7144aae446d9'),  # RunUpdate
    0x3e70: (0xa7, 'cec5ced325e884a1c5ef82592a6f8e10b9bb95be29c2d146e1f9839a33b74ee9'),  # GetSprite
}
LOCAL = {0x0: 0x3440, 0x8: 0x3be0, 0x1c: 0x39c0, 0x78: 0x3650, 0x7c: 0x34b0, 0x8c: 0x3310, 0x90: 0x3320, 0xcc: 0x3300, 0xf4: 0x3520}
INHERITED = {0x30: 0x4b0060, 0xb0: 0x4ad510, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0xe8: 0x4b2670, 0xf0: 0x4aeab0, 0xf8: 0x4ad580,
             0x120: 0x4adb70, 0x130: 0x4b0dc0, 0x134: 0x4b0e20}
# kind: (root, Host, +364c, head, size, own root slots)
CLASSES = {'clock': (0x6d14, 0x6ce0, 0x6cd0, 0x6cc0, {0x0: 0x2d00, 0x188: 0x2cf0, 0x2d8: 0x2e00}),
           'minute': (0x69d0, 0x699c, 0x698c, 0x697c, {0x0: 0x2900, 0x74: 0x2af0, 0x188: 0x28f0, 0x2d8: 0x2970}),
           'hour': (0x668c, 0x6658, 0x6648, 0x6638, {0x0: 0x2460, 0x74: 0x24d0, 0x188: 0x2450, 0x2d8: 0x25c0}),
           'pendulum': (0x6348, 0x6314, 0x6304, 0x62f4, {0x0: 0x20d0, 0x188: 0x20c0, 0x2d8: 0x2140}),
           'drawer': (0x6004, 0x5fd0, 0x5fc0, 0x5fb0, {0x0: 0x1da0, 0x74: 0x1fc0, 0x188: 0x1d90, 0x2d8: 0x1e10}),
           'eyes': (0x5600, 0x55cc, 0x55bc, 0x55ac, {0x0: 0x1200, 0x188: 0x11f0, 0x2d8: 0x1240}),
           'bat': (0x5974, 0x5940, 0x5930, 0x5920, {0x0: 0x1530, 0x188: 0x1520, 0x2d8: 0x1570}),
           'bonez': (0x5cb8, 0x5c84, 0x5c74, 0x5c64, {0x0: 0x19f0, 0x74: 0x1bc0, 0x188: 0x19e0, 0x2d8: 0x1bb0, 0x2dc: 0x1a60, 0x2e0: 0x19d0})}
HOST_UPDATE = {'minute': 0x2b80, 'hour': 0x2710, 'pendulum': 0x22d0, 'drawer': 0x1fa0, 'eyes': 0x13b0, 'bat': 0x1650, 'bonez': 0x1bf0}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class HauntedMansionAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Haunted Mansion.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length=None):
        length = length or BODIES[rva][0]
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva)]

    def text(self, va):
        return self.env.get_data(va - BASE, 80).split(b'\0')[0].decode('latin-1')

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_haunted_mansion_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), 15)
        for row in [('BMP', 'HAUNTEDMANSION'), ('SPR', 'BAT'), ('SPR', 'EYES'), ('WAV', 'ENVHM_CHAINS'), ('WAV', 'ENVHM_LIGHTNING')]:
            self.assertIn(row, names)
        self.assertNotIn(('BMP', 'HAUNTEDMANSIONN'), names)  # no night backdrop: the constructor clears +694
        self.assertEqual([r['name'] for r in packet['modules'][1]['resources']],
                         ['HAUNTEDCLOCK_DRAWER', 'HAUNTEDCLOCK_HOURHAND', 'HAUNTEDCLOCK_MINUTEHAND', 'HAUNTEDCLOCK_PENDULUM', 'MRBONEZ'])

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_and_constructor(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x7030, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x7030, slot), target, hex(slot))
        text = self.env.sections[0]  # the table ends at +134: +138 is not code
        self.assertFalse(BASE + text.VirtualAddress <= self.word(0x7030 + 0x138) < BASE + text.VirtualAddress + text.Misc_VirtualSize)
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x7168, 8)), (-4, 0xc7c))
        ctor = self.asm(0x3210)
        for line in ['mov dword ptr [esi + 4], 0x10007168', 'lea eax, [esi + 0xc80]', 'mov dword ptr [esi], 0x10007030', 'mov dword ptr [esi + 0xae8], 0x10007024',
                     'mov dword ptr [esi + 0xc18], 0x10007014', 'mov dword ptr [ecx + esi + 4], 0x10007004', 'mov dword ptr [esi + 0xc6c], ebx',
                     'mov byte ptr [esi + 0xc7d], 1', 'mov byte ptr [esi + 0xc7e], 1', 'mov dword ptr [esi + 0xc78], ebx', 'mov byte ptr [esi + 0xc7c], 1',
                     'mov dword ptr [esi + 0x21c], ebx', 'mov dword ptr [esi + 0xc70], ebx', 'mov dword ptr [esi + 0xc74], ebx', 'mov byte ptr [esi + 0x9d8], 1',
                     'mov dword ptr [esi + 0xae0], 3', 'mov byte ptr [esi + 0x694], bl']:
            self.assertIn(line, ctor)
        self.assertIn('push 0xc8c', self.asm(0x3e70))
        self.assertEqual(self.word(0x7004 + 8), BASE + 0x4050)  # the head's deleting thunk: sub ecx, 0x198; jmp 10003330
        self.assertEqual(self.asm(0x4050, 0xb), ['sub ecx, 0x198', 'jmp 0x10003330'])
        dtor = self.asm(0x3370)
        for offset in ['0x184', '0x18c', '-0x8cc', '0x188']:  # +c6c, +c74, +21c, +c70 from the +ae8 receiver
            self.assertTrue(any(f'[esi + {offset}]' in line or f'[esi - {offset[1:]}]' in line for line in dtor), offset)

    def test_regions_clicks_and_exit(self):
        regions = self.asm(0x3520)
        self.assertEqual(sum(line == 'add ecx, 0xd0' for line in regions), 5)
        for value in ['0x1a4', '0x400', '0x300', '0x24e', '0x17c', '0x154', '0x1b8', '0x307', '0x3ac']:
            self.assertTrue(any(line.endswith(', ' + value) for line in regions), value)
        clicks = self.asm(0x3440)
        for line in ['mov dword ptr [esp + 4], 0x1c6', 'mov dword ptr [esp + 8], 0x5a', 'mov dword ptr [esp + 0xc], 0x235', 'mov dword ptr [esp + 0x10], 0xac',
                     'call dword ptr [edx + 0x2d8]', 'call dword ptr [edx + 0x120]']:
            self.assertIn(line, clicks)
        self.assertEqual([line for line in self.asm(0x34b0) if 'dword ptr [esi + 0x' in line and line.startswith('mov ecx')],
                         ['mov ecx, dword ptr [esi + 0xc6c]', 'mov ecx, dword ptr [esi + 0xc74]', 'mov ecx, dword ptr [esi + 0x21c]', 'mov ecx, dword ptr [esi + 0xc70]'])

    def test_go_to_builds_the_props(self):
        go = self.asm(0x3650)
        for line in ['cmp byte ptr [edi + 0xc7d], bl', 'mov dword ptr [esi], 0x10006d14', 'mov dword ptr [edi + 0xc6c], esi', 'cmp byte ptr [edi + 0x9d8], bl',
                     'mov dword ptr [esi], 0x10005cb8', 'mov byte ptr [esi + 0x3c68], 1', 'mov dword ptr [edi + 0x21c], esi', 'call dword ptr [esi + 0x2dc]',
                     'mov dword ptr [esi], 0x10005600', 'mov dword ptr [edi + 0xc74], esi', 'call 0x10001430', 'mov dword ptr [edi + 0xc70], eax', 'push 0xfa0']:
            self.assertIn(line, go)
        self.assertEqual(self.imports[0x100053a8], 0x4204e0)  # Sprite_AreaHost::Sprite_AreaHost for MrBonez

    def test_fill_once(self):
        fill = self.asm(0x39c0)
        self.assertEqual([self.text(v) for v in (0x10009fd4, 0x10009fc0, 0x10009fac, 0x10009f9c)],
                         ['Haunted Box', 'Scarecrow Ragdoll', 'Spider Snacks Box', 'Paw Night Light'])
        for line in ['mov al, byte ptr [esp + 0x3c]', 'push 0x10009fd4', 'cmp eax, 2', 'cmp eax, 1', 'lea ecx, [edx - 0xfa]', 'push -0x32']:
            self.assertIn(line, fill)
        self.assertEqual(sum(line == 'call dword ptr [edx + 0x20]' for line in fill), 4)

    def test_run_update_and_hourly_lists(self):
        update = self.asm(0x3be0)
        for line in ['cmp word ptr [esp + 0x22], 0', 'cmp word ptr [esp + 0x22], 1', 'mov ecx, 0x36', 'mov ecx, 0x35', 'mov ecx, 0x39',
                     'mov dword ptr [esp + 0x14], 0x8c', 'mov ebx, 0x226', 'mov byte ptr [esi + 0xc7c], 0', 'mov byte ptr [esi + 0xc7c], 1',
                     'call dword ptr [edx + 0x34]', 'mov al, byte ptr [ecx + 0x3c6c]', 'call 0x100017b0', 'add edi, 0xf0', 'push 0x4b', 'push -0x64',
                     'call dword ptr [ebx + 0x130]']:
            self.assertIn(line, update)
        self.assertEqual(self.imports[0x100054e0], 0x4c21c0)  # Host::RemAlpo
        with open(os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'petz', 'native-haunted-mansion-lifecycle.js'), encoding='utf-8') as f:
            js = f.read()
        for table, count in [(0x921c, 54), (0x9144, 53), (0x92f8, 57)]:
            names = [self.text(self.word(table + 4 * i)) for i in range(count)]
            self.assertIn('[' + ','.join(f'"{n}"' for n in names) + ']', js, hex(table))
        self.assertTrue(any(self.text(self.word(0x92f8 + 4 * i)) == 'Yellow Flying Disc' for i in range(57)))
        self.assertFalse((self.assets.resource_root / 'Toyz' / 'Yellow Flying Disc.toy').exists())
        self.assertTrue((self.assets.resource_root / 'Toyz' / 'Yellow Flying Disk.toy').is_file())

    def test_hourly_gift_is_an_untracked_raw_pointer_in_original(self):
        # Scan every executable section, including past embedded data, rather
        # than only RunUpdate: no other Mansion method clears/registers +c78.
        md = Cs(CS_ARCH_X86, CS_MODE_32)
        md.skipdata = True
        accesses = []
        for section in self.env.sections:
            if section.Characteristics & 0x20000000:
                for ins in md.disasm(section.get_data(), BASE + section.VirtualAddress):
                    if '0xc78' in ins.op_str:
                        accesses.append((ins.address - BASE, f'{ins.mnemonic} {ins.op_str}'))
        self.assertEqual(accesses, [
            (0x32b8, 'mov dword ptr [esi + 0xc78], ebx'),  # constructor zero
            (0x3c1f, 'mov eax, dword ptr [esi + 0xc78]'),
            (0x3cd7, 'mov dword ptr [esi + 0xc78], eax'),  # raw InitFillToyz result
            (0x3cf9, 'mov ecx, dword ptr [esi + 0xc78]'),
            (0x3d2e, 'mov eax, dword ptr [esi + 0xc78]'),
            (0x3d3d, 'mov ecx, dword ptr [esi + 0xc78]'),
            (0x3d4f, 'mov dword ptr [esi + 0xc78], ebx'),
            (0x3d55, 'mov dword ptr [esi + 0xc78], ebx'),
            (0x3d73, 'mov dword ptr [esi + 0xc78], 0'),
        ])
        self.assertEqual(self.asm(0x3cd4, 9), [
            'call dword ptr [eax + 0x20]', 'mov dword ptr [esi + 0xc78], eax'])
        # Minute 1 checks null only, then dereferences the raw actor's vtable.
        self.assertEqual(self.asm(0x3cf9, 10), [
            'mov ecx, dword ptr [esi + 0xc78]', 'test ecx, ecx', 'je 0x10003d64'])
        self.assertEqual(self.asm(0x3d0f, 10), [
            'mov edx, dword ptr [ecx]', 'lea eax, [esp + 0x18]',
            'push eax', 'call dword ptr [edx + 0x34]'])
        # This does not claim that arbitrary pointer arithmetic is absent in
        # external code; the Area table/body tests pin its inherited methods.
        # The assignment never creates the linked reference used by other Areas.

    def test_prop_classes(self):
        for kind, (root, host, member, head, own) in CLASSES.items():
            for slot, rva in own.items():
                self.assertEqual(self.resolve(root, slot), BASE + rva, (kind, hex(slot)))
            if kind in HOST_UPDATE:
                self.assertEqual(self.resolve(host, 8), BASE + HOST_UPDATE[kind], kind)
        self.assertEqual(self.resolve(0x6ce0, 8), 0x4a7670)  # the clock's Host keeps AlpoSprite::RunUpdate
        for kind in ['clock', 'pendulum', 'eyes', 'bat']:  # Draw stays AlpoSprite::Draw
            self.assertEqual(self.resolve(CLASSES[kind][0], 0x74), 0x4ac7e0, kind)
        for kind, (root, *_rest) in CLASSES.items():  # +34 is XSprite::GetDrawPoint (thunk 10004766); physics asks it of an off-screen prop
            self.assertEqual(self.word(root + 0x34), 0x10004766, kind)
            self.assertEqual(self.resolve(root, 0x34), 0x48d490, kind)
        inits = {0x2970: ('HauntedClockMinuteHand', 'HauntedClock_MinuteHand.spr', 'minutehandanim', '0xffff63c0', ['mov eax, 0x55', 'mov ecx, 0x32f']),
                 0x25c0: ('HauntedClockHourHand', 'HauntedClock_HourHand.spr', '1still', '0xffff63c0', []),
                 0x2140: ('HauntedClockPendulum', 'HauntedClock_Pendulum.spr', 'pendulumstill', '0xffff63c0', ['mov eax, 0xc3', 'mov ecx, 0x326']),
                 0x1e10: ('HauntedClockDrawer', 'HauntedClock_Drawer.spr', 'clockdrawerCanim', '0xffff8ad0', ['mov eax, 0x1f4', 'mov ecx, 0x200']),
                 0x1240: ('PaintingEyes', 'eyes.spr', 'eyesanim', '0xffff63c0', []),
                 0x1a60: ('SleepingMrBonez', 'MrBonez.spr', 'MrBonesSleepIdleanim', '0xffff63c0', [])}
        for rva, (name, strip, group, layer, offsets) in inits.items():
            body = self.asm(rva)
            strings = [self.text(int(line.split()[-1], 16)) for line in body if line.startswith('push 0x10009')]
            self.assertIn(name, strings, hex(rva)); self.assertIn(group, strings, hex(rva))
            self.assertTrue(any(s.endswith('\\' + strip) for s in strings), hex(rva))
            self.assertIn(f'mov dword ptr [esi + 0x3b6c], {layer}', body)
            for line in offsets:
                self.assertIn(line, body, hex(rva))
        bat = self.asm(0x1570)
        self.assertIn('push 0x10009c68', bat)  # "Bat"
        self.assertNotIn('call dword ptr [0x10005384]', bat)  # no MoveAlpoToHere: Start does it
        start = self.asm(0x17b0)
        for line in ['mov eax, 0xc8', 'mov ecx, 0x32', 'mov dword ptr [esi + 0x3c60], 0x400', 'call dword ptr [edx + 0xc]', 'call dword ptr [0x10005384]']:
            self.assertIn(line, start)
        fly = self.asm(0x1650)
        for line in ['cmp eax, 0x41a', 'cmp eax, -0x19', 'push 5', 'push 0x32', 'mov byte ptr [esi + 0x83c], 0']:
            self.assertIn(line, fly)
        hour = self.asm(0x2710)
        for line in ['sub ecx, 0x32', 'add ecx, 0x32f', 'add eax, 0x55', 'call dword ptr [eax + 0x48]']:
            self.assertIn(line, hour)
        self.assertEqual(self.text(0x10009e3c), '%dstill')
        self.assertIn('mov ecx, 0x336', self.asm(0x2b80))  # the minute hand's update rectangle is 7 pixels right of its Draw (0x32f)
        self.assertIn('mov ecx, 0x32f', self.asm(0x2af0))
        clock = self.asm(0x2e00)
        for line in ['mov dword ptr [edi + 0x3c60], esi', 'mov dword ptr [edi + 0x3c64], esi', 'mov dword ptr [edi + 0x3c68], esi', 'mov dword ptr [edi + 0x3c6c], esi',
                     'push 0x3c74', 'mov dword ptr [esi], 0x100069d0', 'mov dword ptr [esi], 0x1000668c', 'mov dword ptr [esi], 0x10006348', 'mov dword ptr [esi], 0x10006004']:
            self.assertIn(line, clock)
        self.assertNotIn('call dword ptr [0x1000539c]', clock)  # the clock itself gets no LoadInfo, strip or AddAlpo

    def test_unreferenced_code(self):
        image = self.env.get_memory_mapped_image()
        calls = {BASE + i + 5 + struct.unpack('<i', image[i + 1:i + 5])[0] for i in range(0x1000, 0x4e70) if image[i] == 0xe8}
        for rva in [0x1110, 0x18f0, 0x1cb0, 0x1ff0, 0x2390, 0x2830, 0x2c20, 0x31a0, 0x31d0, 0x3630]:
            self.assertNotIn(BASE + rva, calls, hex(rva))
            self.assertEqual(image.count(struct.pack('<I', BASE + rva)), 0, hex(rva))
        self.assertIn(BASE + 0x1430, calls)


if __name__ == '__main__':
    unittest.main()
