"""Read-only evidence: what every Area module's table holds at the slots that toys, pets and the Mouse ask of the
current room. A slot that is the same exe body in all sixteen modules is routed for every Area by the port's
dispatchers (tests/petz/native-area-slot-routing.test.mjs); the few slots that differ are constants or bodies of the
module's own."""
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from capstone.x86 import X86_OP_IMM, X86_OP_MEM, X86_OP_REG

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
ROOTS = {'Adoption Center': 0x5cc0, 'Arabia': 0x45b8, 'AsianTemple': 0x4fcc, 'Back Yard': 0x6a20, 'Beach': 0x6d3c, 'Circus': 0x736c,
         'Editor': 0x202dc, 'Family Room': 0x73e0, 'Fantasy Castle': 0x5328, 'Haunted Mansion': 0x7030, 'Kitchen': 0x5d48, 'Nursery': 0x5024,
         'Salon': 0x90b4, 'Snow Scene': 0x8760, 'South Seas': 0x4994, 'Wild West': 0xb494}
EXE_TABLES = {'Area': 0x5b590c, 'Crib': 0x5b7c54, 'DownloadArea': 0x5b5a7c}
TRUE, FALSE = 'b001c3', '32c0c3'  # mov al,1; ret  /  xor al,al; ret
SHL = 0x660000  # a stand-in address for the shell globals that 4aeab0 reads the client rectangle from


@unittest.skipUnless((GAME / 'Petz 5.exe').exists(), 'Set PETZ_GAME_DIR for original evidence')
class AreaSlotMatrix(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.exports = {s.ordinal: s.address + 0x400000 for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)
        cls.detail = Cs(CS_ARCH_X86, CS_MODE_32)
        cls.detail.detail = True
        cls.modules = {}
        for name in ROOTS:
            pe = pefile.PE(str(GAME / 'Resource/Area' / (name + '.env')))
            cls.modules[name] = (pe, {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports})

    def slot(self, name, slot):
        """('exe', address) for an import thunk, else ('own', address, first three code bytes in hex)."""
        pe, imports = self.modules[name]
        base = pe.OPTIONAL_HEADER.ImageBase
        target = struct.unpack('<I', pe.get_data(ROOTS[name] + slot, 4))[0]
        code = pe.get_data(target - base, 16)
        if code[:2] == b'\xff\x25':
            return ('exe', self.exports[imports[struct.unpack('<I', code[2:6])[0]]])
        return ('own', target, code[:3].hex(), code)

    def exe_ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.exe.get_data(va - 0x400000, size), va)]

    def test_slots_every_area_module_inherits(self):
        # +14 Host::MoveAlpoInside, +20 Host::InitFillToyz, +a8 GetAreaLibraryList, +b0 GetAdjRegion, +b4 GetSurfaceAt,
        # +b8 GetSurfaceAdjAt, +bc GetHorizonAt, +d0 GetLairList, +e0 GetLoveMood, +100 MakeHoleHere, +104 MakeDirtHere,
        # +12c PlaySoundIndex, +130 PlaySoundIndexMaybe.
        for slot, target in [(0x14, 0x4c1c60), (0x20, 0x4c0a80), (0xa8, 0x4afe80), (0xb0, 0x4ad510), (0xb4, 0x4afc60), (0xb8, 0x4b04e0), (0xbc, 0x4afd20),
                             (0xd0, 0x4ad550), (0xe0, 0x4ad570), (0x100, 0x4b0740), (0x104, 0x4b0810), (0x12c, 0x4b0d70), (0x130, 0x4b0dc0)]:
            for name in ROOTS:
                self.assertEqual(self.slot(name, slot), ('exe', target), (name, hex(slot)))
        for table in EXE_TABLES.values():  # the exe's own three Area tables share +d0, +14 and +20
            for slot, target in [(0xd0, 0x4ad550), (0x14, 0x4c1c60), (0x20, 0x4c0a80)]:
                self.assertEqual(struct.unpack('<I', self.exe.get_data(table + slot - 0x400000, 4))[0], target)
        self.assertEqual(self.exe_ins(0x4ad550, 7), [('lea', 'eax, [ecx + 0x680]'), ('ret', '')])

    def test_indoors(self):
        # +cc: the exe's 4cfdb0 (true) for the Family Room and the Kitchen; a constant of its own elsewhere.
        self.assertEqual(self.exe_ins(0x4cfdb0, 3), [('mov', 'al, 1'), ('ret', '')])
        answers = {}
        for name in ROOTS:
            cell = self.slot(name, 0xcc)
            answers[name] = True if cell == ('exe', 0x4cfdb0) else {TRUE: True, FALSE: False}.get(cell[2], cell[3][:9].hex())
        debug = '558bec51894dfc32c0'  # Wild West is a debug build: push ebp; mov ebp,esp; push ecx; mov [ebp-4],ecx; xor al,al
        self.assertEqual(answers, {'Adoption Center': False, 'Arabia': False, 'AsianTemple': False, 'Back Yard': False, 'Beach': False, 'Circus': False, 'Editor': False,
                                   'Family Room': True, 'Fantasy Castle': True, 'Haunted Mansion': True, 'Kitchen': True, 'Nursery': True, 'Salon': True,
                                   'Snow Scene': False, 'South Seas': False, 'Wild West': debug})
        self.assertEqual((self.slot('Family Room', 0xcc), self.slot('Kitchen', 0xcc)), (('exe', 0x4cfdb0), ('exe', 0x4cfdb0)))
        self.assertEqual((self.slot('Adoption Center', 0xcc)[1], self.slot('Nursery', 0xcc)[1], self.slot('Editor', 0xcc)[1]), (0x10002700, 0x10002a40, 0x1000b410))

    def test_cockroaches_and_mice(self):
        # +e4 is the exe's 4b2670 (false) everywhere but the Kitchen (10002430, true); +e8 is true in five rooms.
        self.assertEqual(self.exe_ins(0x4b2670, 3), [('xor', 'al, al'), ('ret', '')])
        for name in ROOTS:
            cell = self.slot(name, 0xe4)
            self.assertEqual(cell[:2] if name != 'Kitchen' else cell[2], ('exe', 0x4b2670) if name != 'Kitchen' else TRUE, name)
        mice = {}
        for name in ROOTS:
            cell = self.slot(name, 0xe8)
            mice[name] = False if cell == ('exe', 0x4b2670) else {TRUE: True, FALSE: False}.get(cell[2], 'own')
        self.assertEqual({k for k, v in mice.items() if v is True}, {'Arabia', 'AsianTemple', 'Back Yard', 'Family Room', 'South Seas'})
        self.assertEqual({k for k, v in mice.items() if v == 'own'}, {'Editor', 'Wild West'})  # 1000b420 (a mousehole exists); a debug-build false

    def test_host_character_info(self):
        # +f8: eight scene modules have a SetHostCharacterInfo of their own; the others keep Host's 4ad580 (ret 4).
        self.assertEqual(self.exe_ins(0x4ad580, 3), [('ret', '4')])
        own = {name for name in ROOTS if self.slot(name, 0xf8)[0] == 'own'}
        self.assertEqual(own, {'Arabia', 'AsianTemple', 'Back Yard', 'Circus', 'Fantasy Castle', 'Snow Scene', 'South Seas', 'Wild West'})
        for name in set(ROOTS) - own:
            self.assertEqual(self.slot(name, 0xf8), ('exe', 0x4ad580), name)

    def run_body(self, pe, base, imports, va, reg, mem, calls):
        """Run one +f0 body by interpreting the few instruction forms these bodies use. A call or jump through
        an import runs the exe's body; the exe's call to Get_ShlGlobals (4783f0) answers the address SHL."""
        mask = 0xffffffff
        read = lambda address: mem.get(address & mask, 0)

        def write(address, value):
            mem[address & mask] = value & mask
        pc = va
        for _ in range(200):
            ins = next(self.detail.disasm(pe.get_data(pc - base, 16), pc))
            pc += ins.size
            ops = ins.operands
            address = lambda op: ((reg[ins.reg_name(op.mem.base)] if op.mem.base else 0) + op.mem.disp) & mask
            get = lambda op: reg[ins.reg_name(op.reg)] if op.type == X86_OP_REG else op.imm & mask if op.type == X86_OP_IMM else read(address(op))

            def put(op, value):
                if op.type == X86_OP_REG:
                    reg[ins.reg_name(op.reg)] = value & mask
                else:
                    write(address(op), value)

            def push(value):
                reg['esp'] = (reg['esp'] - 4) & mask
                write(reg['esp'], value)
            if ins.mnemonic == 'mov':
                put(ops[0], get(ops[1]))
            elif ins.mnemonic == 'add':
                put(ops[0], get(ops[0]) + get(ops[1]))
            elif ins.mnemonic == 'sub':
                put(ops[0], get(ops[0]) - get(ops[1]))
            elif ins.mnemonic == 'push':
                push(get(ops[0]))
            elif ins.mnemonic == 'pop':
                put(ops[0], read(reg['esp']))
                reg['esp'] = (reg['esp'] + 4) & mask
            elif ins.mnemonic in ('call', 'jmp') and ops[0].type == X86_OP_MEM and not ops[0].mem.base:
                target = self.exports[imports[ops[0].mem.disp & mask]]
                calls.append(target)
                if ins.mnemonic == 'call':
                    push(pc)
                self.run_body(self.exe, 0x400000, {}, target, reg, mem, calls)
                if ins.mnemonic == 'jmp':
                    return
            elif ins.mnemonic == 'call' and ops[0].type == X86_OP_IMM:
                self.assertEqual(ops[0].imm, 0x4783f0)  # Get_ShlGlobals
                reg['eax'] = SHL
            elif ins.mnemonic == 'ret':
                reg['esp'] = (reg['esp'] + 4 + (ops[0].imm if ops else 0)) & mask
                return
            else:
                self.fail('unexpected instruction %s %s at %x' % (ins.mnemonic, ins.op_str, ins.address))
        self.fail('no return from %x' % va)

    def boundary(self, name, client):
        """(left, top, right, bottom) that the Area module's +f0 writes for a shell client rectangle, and the exe bodies it ran."""
        pe, imports = self.modules[name]
        out, stack, calls = 0x20000, 0x70000, []
        mem = {SHL + 0x2ac + 4 * i: value & 0xffffffff for i, value in enumerate(client)}  # RECT left, top, right, bottom
        mem[stack] = 0xdead0000
        mem[stack + 4] = out
        reg = {'eax': 0, 'ecx': 0x30000, 'edx': 0, 'esi': 0x51, 'ebp': 0x52, 'esp': stack}
        self.run_body(pe, pe.OPTIONAL_HEADER.ImageBase, imports, struct.unpack('<I', pe.get_data(ROOTS[name] + 0xf0, 4))[0], reg, mem, calls)
        self.assertEqual((reg['esp'], reg['esi'], reg['ebp']), (stack + 8, 0x51, 0x52), name)  # ret 4, registers kept
        signed = lambda value: value - (1 << 32) if value & 0x80000000 else value
        return tuple(signed(mem[out + 4 * i]) for i in range(4)), calls

    def test_world_boundary(self):
        # +f0 GetWorldBoundary. Area 4aeab0 answers the shell's client rectangle with every edge 200 further out.
        # Six modules keep it; nine call it and raise the top by another 1,000; the Wild West's 100055f0 calls it,
        # raises the top by 1,000 and moves each side 200 further out. Every own body calls 4aeab0 exactly once.
        for table in EXE_TABLES.values():
            self.assertEqual(struct.unpack('<I', self.exe.get_data(table + 0xf0 - 0x400000, 4))[0], 0x4aeab0)
        base = {'Family Room', 'Fantasy Castle', 'Haunted Mansion', 'Kitchen', 'Nursery', 'Salon'}
        top = {'Adoption Center': 0x100031e0, 'Arabia': 0x10001850, 'AsianTemple': 0x10002540, 'Back Yard': 0x100029c0, 'Beach': 0x10002cb0,
               'Circus': 0x10003330, 'Editor': 0x1000f010, 'Snow Scene': 0x10002cb0, 'South Seas': 0x10001a70}
        self.assertEqual(set(ROOTS) - base - set(top), {'Wild West'})
        for name in ROOTS:
            cell = self.slot(name, 0xf0)
            self.assertEqual(cell[:2], ('exe', 0x4aeab0) if name in base else ('own', 0x100055f0 if name == 'Wild West' else top[name]), name)
            for client in [(0, 0, 1024, 768), (10, 20, 810, 620)]:
                left, up, right, bottom = client
                expected = (left - 200, up - 200, right + 200, bottom + 200)
                if name in top:
                    expected = (left - 200, up - 1200, right + 200, bottom + 200)
                if name == 'Wild West':
                    expected = (left - 400, up - 1200, right + 400, bottom + 200)
                self.assertEqual(self.boundary(name, client), (expected, [0x4aeab0]), (name, client))
        self.assertEqual(self.boundary('Wild West', (0, 0, 1024, 768))[0], (-400, -1200, 1424, 968))
        self.assertEqual(self.boundary('Arabia', (0, 0, 1024, 768))[0], (-200, -1200, 1224, 968))
        self.assertEqual(self.boundary('Kitchen', (0, 0, 1024, 768))[0], (-200, -200, 1224, 968))


if __name__ == '__main__':
    unittest.main()
