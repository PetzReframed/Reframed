"""Recover constructor stores independently from the pinned executable."""
import json
import os
from pathlib import Path
from hashlib import sha256
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from capstone.x86 import X86_OP_REG, X86_OP_IMM, X86_OP_MEM


class Evidence:
    def __init__(self):
        self.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        assert sha256(self.pe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        self.dis = Cs(CS_ARCH_X86, CS_MODE_32)
        self.dis.detail = True

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.dis.disasm(self.read(address, size), address))

    def constructors(self, kind):
        start, size = {'goal': (0x50c390, 0x1c4a), 'plan': (0x511c80, 0x1d1d), 'action': (0x5177b0, 0x16f1)}[kind]
        calls = [int(i.op_str, 16) for i in self.instructions(start, size) if i.mnemonic == 'call' and i.op_str.startswith('0x')]
        if kind == 'goal': return [a for a in calls if a >= 0x530000]
        if kind == 'plan': return [a for a in calls if a >= 0x550000]
        return [a for a in calls if a not in {0x4f6850, 0x50c030, 0x518eb0, 0x4b9240, 0x50dfe0, 0x45b3a0}]

    def constructor_stores(self, address):
        # Restricted straight-line evaluator of the observed constructor vocabulary.
        # Any new instruction fails the audit instead of silently approximating it.
        registers = {'ecx': 0x10000000, 'esp': 0x20000000}
        memory, stores = {}, {}
        aliases = {'al': ('eax', 8), 'cl': ('ecx', 8), 'dl': ('edx', 8), 'bl': ('ebx', 8),
                   'ax': ('eax', 16), 'cx': ('ecx', 16), 'dx': ('edx', 16)}
        def reg(name):
            base, bits = aliases.get(name, (name, 32))
            return registers.get(base, 0) & ((1 << bits) - 1)
        def setreg(name, value):
            base, bits = aliases.get(name, (name, 32)); mask = (1 << bits) - 1
            registers[base] = (registers.get(base, 0) & ~mask) | (value & mask)
        def location(ins, op):
            m = op.mem
            return (reg(ins.reg_name(m.base)) + reg(ins.reg_name(m.index)) * m.scale + m.disp) & 0xffffffff
        def get(ins, op):
            if op.type == X86_OP_REG: return reg(ins.reg_name(op.reg))
            if op.type == X86_OP_IMM: return op.imm & 0xffffffff
            a = location(ins, op)
            if 0x400000 <= a < 0x700000: return int.from_bytes(self.read(a, op.size), 'little')
            return sum(memory[a + k] << (8 * k) for k in range(op.size))
        def put(ins, op, value):
            if op.type == X86_OP_REG: setreg(ins.reg_name(op.reg), value); return
            a = location(ins, op)
            for k in range(op.size): memory[a + k] = (value >> (8 * k)) & 255
            if 0x10000000 <= a < 0x10000100: stores[(a - 0x10000000, op.size)] = value & ((1 << (op.size * 8)) - 1)
        def push(value):
            registers['esp'] -= 4
            for k in range(4): memory[registers['esp'] + k] = (value >> (8 * k)) & 255
        def pop():
            a = registers['esp']; registers['esp'] += 4
            return sum(memory[a + k] << (8 * k) for k in range(4))
        def execute(a):
            for ins in self.instructions(a, 400):
                op = ins.operands; m = ins.mnemonic
                if m == 'mov': put(ins, op[0], get(ins, op[1]))
                elif m == 'push': push(get(ins, op[0]))
                elif m == 'pop': put(ins, op[0], pop())
                elif m == 'call':
                    if op[0].type == X86_OP_MEM:
                        assert location(ins, op[0]) == 0x5a73a8
                        registers['eax'] = 0  # Dynamic rand store separately identified below.
                    else:
                        target = get(ins, op[0]); assert target in (0x51ae60, 0x51b000, 0x524a40)
                        push(ins.address + ins.size); execute(target)
                elif m == 'ret':
                    if a in (0x51ae60, 0x51b000, 0x524a40):
                        pop(); registers['esp'] += op[0].imm if op else 0
                    return
                elif m in ('xor', 'or', 'and', 'add', 'sub'):
                    x, y = get(ins, op[0]), get(ins, op[1])
                    put(ins, op[0], {'xor': lambda: x ^ y, 'or': lambda: x | y, 'and': lambda: x & y, 'add': lambda: x + y, 'sub': lambda: x - y}[m]())
                elif m == 'sar': put(ins, op[0], (get(ins, op[0]) if get(ins, op[0]) < 0x80000000 else get(ins, op[0]) - 0x100000000) >> get(ins, op[1]))
                elif m == 'cdq': registers['edx'] = 0
                elif m == 'idiv': registers['edx'], registers['eax'] = registers['eax'] % get(ins, op[0]), registers['eax'] // get(ins, op[0])
                elif m == 'cmp': registers['compare'] = get(ins, op[0]) - get(ins, op[1])
                elif m == 'setge': put(ins, op[0], int(registers['compare'] >= 0))
                elif m == 'dec': put(ins, op[0], get(ins, op[0]) - 1)
                else: raise AssertionError((hex(ins.address), m, ins.op_str))
            raise AssertionError('constructor without RET')
        execute(address)
        return [[offset, width, value] for (offset, width), value in sorted(stores.items())]

    def rows(self, kind):
        rows = []
        for constructor in self.constructors(kind):
            stores = self.constructor_stores(constructor)
            table = next(v for o, w, v in stores if o == 0)
            destructor, execute, clone = struct.unpack('<III', self.read(table, 12))
            instructions = self.instructions(clone, 130)
            allocation = next(i for i, ins in enumerate(instructions) if ins.mnemonic == 'call' and ins.op_str == '0x463ff0')
            size = next(ins.operands[0].imm for ins in reversed(instructions[:allocation]) if ins.mnemonic == 'push' and ins.operands[0].type == X86_OP_IMM)
            row = {'constructor': constructor, 'vtable': table, 'execute': execute, 'clone': clone, 'destructor': destructor, 'size': size, 'stores': stores}
            if kind != 'action':
                name = next(v for o,w,v in stores if o == (0x1c if kind == 'goal' else 8))
                row['name'] = self.read(name, 120).split(b'\0')[0].decode('ascii')
            rows.append(row)
        return rows


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBehaviorRegistryTests(unittest.TestCase):
    def test_every_constructor_store_and_registration_order(self):
        evidence = Evidence()
        source = Path('web/petz/native-behavior-registry-data.js').read_text()
        actual = json.loads(source.split('Object.freeze(', 1)[1].split(');', 1)[0])
        expected = {kind: evidence.rows(kind) for kind in ('goal', 'plan', 'action')}
        self.assertEqual(actual, expected)
        self.assertEqual([len(expected[k]) for k in expected], [107, 110, 86])
        self.assertEqual(expected['goal'][95]['vtable'], 0x5be948)
        self.assertEqual(expected['plan'][91]['vtable'], 0x5beff8)

    def test_native_allocation_registration_copy_and_rng_bodies(self):
        evidence = Evidence()
        for address, size, digest in [
            (0x50bc70, 0x17d, '50e699f68fc2d4d6337d4bb8b9dd8ae26506fddbd701046827816323034042cc'),
            (0x50bdf0, 0x96, '15d7c7937479a2a728405f626ef21f13d41def5f3c62db185b2f5237a2197838'),
            (0x50be90, 0xcd, 'bdef03a95f3e64d0792cbc8f77ede04b37b885bc2391f5d5b3936ebd8afed395'),
            (0x50bf60, 0xcd, '26d8293e57a2a2e4cc39ac391c4b7e9c277d922efea670e1cd84e86c4495bbe4'),
            (0x50c030, 0xcd, 'dd988da65704a32d112a0786891346dc8841bf3a406689043daae7a4b2f8f8e6'),
            (0x4efa00, 0x56, '9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),
            (0x51aec0, 0x8a, '91632d511fbb1af9b34f8fb1589cb67197dd21f0d2406e3b5fd070046f0ffa2c'),
            (0x51b030, 0x46, '404be908aa81abde066056210ed35065da0c01cf8fe28182eb18f77fad3e158f'),
            (0x524a70, 0x50, 'cebc5f8a66f7efeeb150789da65ef69ebc76b86a390660e6d5f2b2d34566560f'),
            (0x56c190, 0x42, '60ea5beb0a3848242f90f217913359fef6c5c089b518e9f8a7af5b8bcee512e4'),
            (0x56c1e0, 0x21, 'c956e455906b7711b6b6b1452fa09141dab99448dd76e4b03c67f84e02ba8e1d'),
        ]:
            self.assertEqual(sha256(evidence.read(address, size)).hexdigest(), digest, hex(address))

    def test_every_default_deleting_destructor_reaches_the_same_condition_cleanup(self):
        evidence = Evidence()
        for kind in ('goal', 'plan', 'action'):
            for row in evidence.rows(kind):
                instructions = evidence.instructions(row['destructor'], 70)
                body = instructions[:next(i for i, ins in enumerate(instructions) if ins.mnemonic == 'ret') + 1]
                calls = [int(ins.op_str, 16) for ins in body if ins.mnemonic == 'call']
                self.assertEqual(calls[1:], [0x463fe0])
                self.assertTrue(any(ins.mnemonic == 'test' and ins.op_str == 'byte ptr [esp + 8], 1' for ins in body))
                if kind == 'action': self.assertEqual(calls[0], 0x4f6850)
                else:
                    cleanup = evidence.instructions(calls[0], 11)
                    self.assertEqual([(i.mnemonic, i.op_str) for i in cleanup], [
                        ('mov', f'dword ptr [ecx], 0x{row["vtable"]:x}'), ('jmp', '0x51af50')])


if __name__ == '__main__': unittest.main()
