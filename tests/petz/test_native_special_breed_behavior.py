"""Byte evidence for the Bunny and Pig modules' own behaviours.

web/petz/native-special-breed-behavior.js ports the goal, plan and state tables the
two breed initializations register; native-pet-food-preference.js,
native-pet-eat-food.js, native-pet-state37.js, native-pet-swatting-selection.js
and native-pet-update-environment.js carry the Pig's own Pet virtuals. These
tests pin the module bytes each branch was read from.
"""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

RESOURCE = Path(os.environ.get("PETZ_GAME_DIR", "")) / "Resource"
PIG, BUNNY = RESOURCE / "Dogz" / "Pig.dog", RESOURCE / "Catz" / "Bunny.cat"
WEB = Path(__file__).parents[2] / "web"
MD = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)


def image(path):
    pe = pefile.PE(str(path))
    return pe, pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()


def disassembly(path, start, end):
    _, base, img = image(path)
    return '\n'.join(f'{i.mnemonic} {i.op_str}' for i in MD.disasm(img[start - base:end - base], start))


@unittest.skipUnless(PIG.is_file() and BUNNY.is_file(), "Petz 5 install required")
class SpecialBreedBehaviour(unittest.TestCase):
    def test_module_identities(self):
        self.assertEqual(sha256(PIG.read_bytes()).hexdigest(), "be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8")
        self.assertEqual(sha256(BUNNY.read_bytes()).hexdigest(), "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a")

    def test_rooting_point_numeric_viewport_left_and_conditional_fallback(self):
        _, base, img = image(PIG)
        body = img[0x4780:0x48a2]
        self.assertEqual(sha256(body).hexdigest(), "d5f58d9370675a00eec2142cc6e9e5fd4bd9b491b3d915f777c1ec8de56944bd")
        self.assertEqual(img[0x4803:0x4809].hex(), '8b90ac020000')  # mov edx, dword ptr [eax + 0x2ac]
        self.assertEqual(img[0x480e:0x4810].hex(), '3bca')  # cmp ecx, edx
        self.assertEqual(img[0x4810:0x4812].hex(), '7c14')  # jl 0x10004826
        self.assertEqual(img[0x4864:0x486a].hex(), '8b90ac020000')  # mov edx, dword ptr [eax + 0x2ac]
        self.assertEqual(img[0x486f:0x4871].hex(), '3bca')  # cmp ecx, edx
        self.assertEqual(img[0x4871:0x4873].hex(), '7c23')  # jl 0x10004896
        self.assertEqual(img[0x4882:0x4885].hex(), '3b780c')  # cmp edi, dword ptr [eax + 0xc]
        self.assertEqual(img[0x4885:0x4887].hex(), '7d0f')  # jge 0x10004896
        self.assertEqual(img[0x4893:0x4896].hex(), 'c20800')  # ret 8
        self.assertEqual(img[0x489f:0x48a2].hex(), 'c20800')  # ret 8

    def test_descriptor_tables(self):
        _, base, img = image(PIG)
        slots = lambda rva, n: [struct.unpack_from('<I', img, rva + 4 * k)[0] for k in range(n)]
        # goal: +0 delete, +4 Execute, +8 Clone, +c Filter; plan/state: +0, +4 Execute, +8 Clone
        self.assertEqual(slots(0x8e08, 4)[1::2], [0x10004080, 0x10003d30])
        self.assertEqual(slots(0x8df4, 4)[1::2], [0x10002ed0, 0x10002c40])
        self.assertEqual(slots(0x8de0, 4)[1::2], [0x10003240, 0x10002fa0])
        self.assertEqual(slots(0x8dcc, 4)[1::2], [0x10003a70, 0x10003590])
        self.assertEqual(slots(0x8dbc, 2)[1], 0x10004260)
        self.assertEqual(slots(0x8dac, 2)[1], 0x10003300)
        self.assertEqual(slots(0x8d9c, 2)[1], 0x100049c0)
        _, bbase, bimg = image(BUNNY)
        bunny = [struct.unpack_from('<I', bimg, 0x5554 + 4 * k)[0] for k in range(4)]
        self.assertEqual(bunny[1::2], [0x10001c40, 0x10001c30])
        self.assertEqual(bimg[0x1c30:0x1c35], bytes.fromhex('33c0c22400'))  # xor eax,eax; ret 0x24

    def test_pig_goal_bodies(self):
        naughty = disassembly(PIG, 0x10002ed0, 0x10002f00)
        self.assertIn('mov dword ptr [ecx + 0x44], 0x3a', naughty)
        roll = disassembly(PIG, 0x10003240, 0x100032bb)
        self.assertIn('mov eax, dword ptr [eax + 0x4bd8]', roll)
        rooting = disassembly(PIG, 0x10004080, 0x10004218)
        for needle in ('mov dword ptr [esi + 0x44], 0x40', 'mov eax, dword ptr [eax + 0x4bdc]', 'cmp edx, 0x46', 'cmp edx, 0x5a'):
            self.assertIn(needle, rooting)
        rooting_filter = disassembly(PIG, 0x10003d30, 0x10004075)
        for needle in ('cmp eax, 1', 'cmp eax, 3', 'cmp esi, 0xa', 'cmp eax, 0x14', 'mov dword ptr [ecx], 0x62', 'mov dword ptr [edx], 0x4b'):
            self.assertIn(needle, rooting_filter)
        _, base, img = image(PIG)
        self.assertEqual(struct.unpack_from('<dd', img, 0x10009848 - base), (75.0, 1.2))
        push = disassembly(PIG, 0x10003590, 0x10003a6f)
        for needle in ('mov cl, byte ptr [eax + 0x2b]', 'call dword ptr [eax + 0x85c]', 'cmp eax, 0x50', 'push 0x32\npush 0x64', 'push 0x4b\npush 0x64', 'push 0xa', 'imul ebp'):
            self.assertIn(needle, push)
        push_execute = disassembly(PIG, 0x10003a70, 0x10003c95)
        self.assertIn('mov dword ptr [esi + 0x44], 0x45', push_execute)
        self.assertIn('call dword ptr [edx + 0x35c]', push_execute)
        self.assertIn('mov dword ptr [esi + 0x98], 0', push_execute)

    def test_pig_plans_and_state(self):
        roll = disassembly(PIG, 0x10003300, 0x10003539)
        for needle in ('push 0\nmov ecx, dword ptr [edx + 0x10]', 'push 8\nmov ecx, dword ptr [ecx + 0x10]', 'push 0x1aa', 'call 0x100059c0', 'call 0x10005a70'):
            self.assertIn(needle, roll)
        _, base, img = image(PIG)
        self.assertEqual(list(img[0x10004764 - base:0x10004764 - base + 17]), [0, 1, 2, 9, 3, 9, 4, 5, 6, 9, 9, 9, 7, 9, 9, 9, 8])
        rooting = disassembly(PIG, 0x10004260, 0x10004737)
        for needle in ('mov dword ptr [ebp + 0x38], 8', 'push 0x183', 'push 0x668', 'cmp eax, 0x20', 'cmp edx, 0x50', 'mov dword ptr [esi + 0x3d68], 0x40'):
            self.assertIn(needle, rooting)
        state = disassembly(PIG, 0x100049c0, 0x100052e0)
        for needle in ('cmp edi, 0x3c', 'cmp edi, 0x64', 'mov ebp, 0x4f', 'call dword ptr [eax + 0x8c4]', 'push 0xa\ncall dword ptr [ebx + 0x1f0]', 'cmp edx, 0x46', 'mov eax, dword ptr [esi + 0x4be0]', 'push 4'):
            self.assertIn(needle, state)
        self.assertEqual(list(img[0x100052e8 - base:0x100052e8 - base + 8]), [0] * 8)

    def test_pig_pet_virtuals(self):
        _, base, img = image(PIG)
        table = 0x8e94
        slot = lambda o: struct.unpack_from('<I', img, table + o)[0]
        self.assertEqual([slot(o) for o in (0x4d8, 0x4dc, 0x4e0, 0x4f4, 0x614)], [0x10002910, 0x10002be0, 0x10002950, 0x100022a0, 0x10005300])
        self.assertEqual(img[0x2be0:0x2bec], bytes.fromhex('8b44240485c00f95c0c20400'))  # food != 0
        ate = disassembly(PIG, 0x10002910, 0x10002949)
        self.assertIn('push 0xd', ate)
        self.assertIn('call dword ptr [edx + 0x14]', ate)
        misc = disassembly(PIG, 0x100022a0, 0x1000290b)
        for needle in ('mov eax, 0xf0f0f0f1', 'cmp eax, 0x3c', 'push 0xa\npush 5', 'cmp dword ptr [esi + 0x3d04], 9', 'push 0x37\npush 4', 'push 0x37\npush 6'):
            self.assertIn(needle, misc)
        swat = disassembly(PIG, 0x10005300, 0x100054ef)
        self.assertIn('push 0xa\nmov eax, dword ptr [esi]\ncall dword ptr [eax + 0xe8]', swat)
        self.assertNotIn('0x350', swat)

    def test_film_destructors(self):
        # Each module film's slot 0 calls ~Petz5Filmstrip (EXE ordinal 1097) and, with
        # flag 1, PetzDelete (5638): native-breed-deletion.js destroys it as an EXE film.
        for path, table, dtor, iat in ((BUNNY, 0x558c, 0x100016f0, (0x10004a54, 0x100049f4)), (PIG, 0x8d90, 0x100019b0, (0x100080a0, 0x10008090))):
            pe, base, img = image(path)
            self.assertEqual(struct.unpack_from('<I', img, table)[0], dtor)
            body = disassembly(path, dtor, dtor + 0x1e)
            self.assertIn(f'call dword ptr [{hex(iat[0])}]', body)
            self.assertIn(f'call dword ptr [{hex(iat[1])}]', body)
            ordinals = {imp.address: imp.ordinal for entry in pe.DIRECTORY_ENTRY_IMPORT for imp in entry.imports}
            self.assertEqual([ordinals[a] for a in iat], [1097, 5638])
        self.assertIn("film.field0=NATIVE_TEXTURE_BITMAP_VTABLE;", (WEB / 'native-breed-deletion.js').read_text(encoding='utf-8'))

    def test_asleep_locomotion_branch(self):
        # State 4 (524f70) 526f8d..526fd0, reached by a sleepy pig: asleep, +3bc then +8c4(0xbc or 0x54a).
        exe = RESOURCE.parent / "Petz 5.exe"
        body = disassembly(exe, 0x526f8d, 0x526fd2)
        for needle in ('call dword ptr [eax + 0x310]', 'call dword ptr [edx + 0x3bc]', 'shl ecx, 1', 'setl dl', 'and edx, 0x48e', 'add edx, 0xbc', 'call dword ptr [eax + 0x8c4]', 'jmp 0x527044'):
            self.assertIn(needle, body)
        self.assertIn("virtual(actor,0x8c4,distance<((s.field3e04<<1)|0)?0xbc:0x54a);selected=null;", (WEB / 'native-pet-state-locomotion.js').read_text(encoding='utf-8'))

    def test_hart_leaves_with_the_room(self):
        # A natural mating's Hart is still in the room when a due litter takes its
        # mother to the Nursery: Area exit calls its +1b0 (bare RET) and +10 (false).
        exe = RESOURCE.parent / "Petz 5.exe"
        pe, base, img = image(exe)
        slot = lambda o: struct.unpack_from('<I', img, 0x5bb3d8 + o - base)[0]
        self.assertEqual([slot(o) for o in (0x10, 0x1c, 0x20, 0x18c, 0x1b0)], [0x4b2670, 0x4b2670, 0x4b2670, 0x4206c0, 0x4098f0])
        self.assertEqual(img[0x4b2670 - base:0x4b2673 - base], bytes.fromhex('32c0c3'))  # xor al,al; ret
        self.assertEqual(img[0x4098f0 - base], 0xc3)
        self.assertIn('||table===NATIVE_HART_TABLES.root;', (WEB / 'native-area-activation.js').read_text(encoding='utf-8'))

    def test_port_sources(self):
        behaviour = (WEB / 'native-special-breed-behavior.js').read_text(encoding='utf-8')
        for needle in ("if(breed==='Bunny.cat'&&rva===0x5554)return 0;", 'token.field44=0x3a;', 'token.field44=s.field4bd8;',
                       'return Math.trunc(1.2*75)|0;', 'const action=category>=1&&category<=8?0x4f:-1;',
                       'inv(t,t.execution.field0,0x1f0,10,random);', 'newState(s.field4be0)',
                       'const child=createNativeGoalGiftFilter(world).child,',
                       'rows=createNativeSocialCandidateQuery(world),at=(p,i)=>rows.refAt(p,i);'):  # +85c FindSmallDesktopToy 573100 (ordinal 4025)
            self.assertIn(needle, behaviour)


if __name__ == '__main__':
    unittest.main()
