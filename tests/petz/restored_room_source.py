"""Read-only comparison of a room module of the earlier game with its Petz 5 namesake (the restored rooms).

A routine is listed with Capstone. Module addresses in the listing are replaced by what they name: an import by its
exported name, a string by its text, a table by its class and member offset, a routine of the module by its pairing
name, a branch target inside the routine by its rank among the routine's targets. The earlier game's listing is then
translated by the layout rules a test states and proves (field displacements, virtual slots, object sizes and the
renamed filmstrip class). Equal listings are an identical body. Otherwise the two skeletons are compared: the calls
in their order, the immediates and the field displacements, each counted. Their exact differences are the change.
The skeleton does not compare branch conditions or register use; a test that classifies a body as changed states
the differences it found, nothing about the rest. A class of the executables is listed the same way from an
ExecutableCode, its calls and addresses named by the executable's exports (export_names).

Nothing here reads a file when it is imported. See docs/petz/world/restored-rooms.md.
"""
import os
import re
import struct
from collections import Counter
from pathlib import Path
from types import SimpleNamespace

VARIABLES = (('PETZ_GAME_DIR', 'Petz 5.exe'), ('PETZ4_GAME_DIR', 'Petz 4.exe'))
MODULE = re.compile(r'0x1[0-9a-f]{7}')
EXECUTABLE = re.compile(r'0x[4-6][0-9a-f]{5}\b')
FIELD = re.compile(r'(\[[^\]]*) ([+-]) (0x[0-9a-f]+)\]')
SLOT_CALL = re.compile(r'(call|jmp) dword ptr \[e[a-z]{2} \+ (0x[0-9a-f]+)\]')


def missing_installation():
    """The sentence a test skips with when an installation it needs is not set, else None."""
    for name, program in VARIABLES:
        folder = os.environ.get(name)
        if not folder or not (Path(folder) / program).is_file():
            return f'Set {name} to the original installation for this evidence.'
    return None


def installation(version):
    """The folder of the Petz 5 (5) or earlier (4) installation."""
    return Path(os.environ['PETZ_GAME_DIR' if version == 5 else 'PETZ4_GAME_DIR'])


class Executable:
    """An original executable's export table: names by ordinal, addresses by name and names by address."""

    def __init__(self, path):
        import pefile
        self.pe = pefile.PE(str(path), fast_load=True)
        self.pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
        self.base = self.pe.OPTIONAL_HEADER.ImageBase
        self.names, self.address, self.at = {}, {}, {}
        for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols:
            if symbol.name:
                name, va = symbol.name.decode(), self.base + symbol.address
                self.names[symbol.ordinal] = name
                self.address[name] = va
                self.at.setdefault(va, set()).add(name)

    def data(self, va, size):
        return self.pe.get_data(va - self.base, size)

    def dword(self, va):
        return struct.unpack('<I', self.data(va, 4))[0]

    def slot_names(self, table, slot):
        """Every exported name of the body a vtable holds at a slot."""
        return self.at.get(self.dword(self.address[table] + slot), set())


class Module:
    """A room module (an .env file) with its imports resolved through its executable."""

    def __init__(self, path, executable):
        import pefile
        self.raw = Path(path).read_bytes()
        self.pe = pefile.PE(data=self.raw)
        self.base = self.pe.OPTIONAL_HEADER.ImageBase
        self.image = self.pe.get_memory_mapped_image()
        text = next(s for s in self.pe.sections if s.Name.rstrip(b'\0') == b'.text')
        self.text = (text.VirtualAddress, text.VirtualAddress + text.Misc_VirtualSize)
        self.imports = {}
        for entry in self.pe.DIRECTORY_ENTRY_IMPORT:
            for item in entry.imports:
                self.imports[item.address] = item.name.decode() if item.name else executable.names.get(item.ordinal, f'#{item.ordinal}')
        self.relocations = {e.rva for block in getattr(self.pe, 'DIRECTORY_ENTRY_BASERELOC', []) for e in block.entries if e.type == 3}

    def dword(self, rva):
        if rva < 0 or rva + 4 > len(self.image):
            return 0
        return struct.unpack_from('<I', self.image, rva)[0]

    def cstring(self, rva):
        if rva < 0 or rva >= len(self.image):
            return ''
        end = self.image.find(b'\0', rva, rva + 201)
        text = self.image[rva:end] if end >= 0 else b''
        if len(text) < 3 or any(c < 32 or c > 126 for c in text):
            return ''
        return text.decode('ascii')

    def slot(self, table, slot):
        """('imp', exported name) when a vtable slot holds an import thunk, else ('own', rva of the body)."""
        target = self.dword(table + slot) - self.base
        if self.image[target:target + 2] == b'\xff\x25':
            return ('imp', self.imports[self.dword(target + 2)])
        return ('own', target)

    def type_names(self):
        """The RTTI type names (.?AV...) the module carries."""
        return set(re.findall(rb'\.\?AV[\w@?$]+', self.raw))

    def resources(self):
        """(type, name) -> bytes of every resource; a name or type id is kept as its number."""
        result = {}
        for kind in self.pe.DIRECTORY_ENTRY_RESOURCE.entries:
            key = str(kind.name) if kind.name else kind.id
            for item in kind.directory.entries:
                name = str(item.name) if item.name else item.id
                data = item.directory.entries[0].data.struct
                result[(key, name)] = self.pe.get_data(data.OffsetToData, data.Size)
        return result


class ExecutableCode(Module):
    """An original executable read as a room module is read, for Routine: its own code, its imports (an import by
    ordinal is #n) and its relocations. Its addresses are 0x400000 to 0x6fffff."""
    pattern = EXECUTABLE

    def __init__(self, path):
        super().__init__(path, SimpleNamespace(names={}))


def export_names(executable):
    """The routine names of an executable's exports by rva: the first name in sorted order where several exports
    share one body."""
    return {va - executable.base: min(names) for va, names in executable.at.items()}


class Routine:
    """One body: its normalised listing and its skeleton."""

    def __init__(self, module, start, length, names):
        from capstone import Cs, CS_ARCH_X86, CS_MODE_32
        self.module, self.start, self.end, self.names = module, start, start + length, names
        code = module.image[start:start + length]
        self.instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, module.base + start))
        if sum(i.size for i in self.instructions) != length:
            raise AssertionError(f'{start:#x}: {length:#x} bytes do not decode as whole instructions')
        addresses = {i.address for i in self.instructions}
        self.pattern = getattr(module, 'pattern', MODULE)
        targets = {int(i.op_str, 16) for i in self.instructions
                   if (i.mnemonic.startswith('j') or i.mnemonic == 'call') and self.pattern.fullmatch(i.op_str)}
        self.rank = {t: n for n, t in enumerate(sorted(targets & addresses))}

    def symbol(self, va, wide, depth=0):
        m, rva = self.module, va - self.module.base
        if va in m.imports:
            return 'imp:' + m.imports[va]
        if self.start <= rva < self.end:
            return f'L{self.rank[va]}' if va in self.rank else f'L?{rva - self.start:x}'
        if rva in self.names:
            return 'fn:' + self.names[rva]
        if m.image[rva:rva + 2] == b'\xff\x25' and m.dword(rva + 2) in m.imports:
            return 'imp:' + m.imports[m.dword(rva + 2)]
        if m.text[0] <= rva < m.text[1]:
            if m.image[rva] == 0xb8 and m.dword(m.dword(rva + 1) - m.base) == 0x19930520:
                return f'eh:{m.dword(m.dword(rva + 1) - m.base + 4)}'
            count = 0
            while self.start <= m.dword(rva + 4 * count) - m.base < self.end:
                count += 1
            return f'jt:{count}' if count else 'code'
        if m.image[rva + 8:rva + 11] == b'.?A':
            return 'td:' + m.cstring(rva + 8)
        locator = m.dword(rva - 4) - m.base
        if 0 < locator < len(m.image) and m.dword(locator) == 0:
            descriptor = m.dword(locator + 12) - m.base
            if 0 < descriptor < len(m.image) and m.image[descriptor + 8:descriptor + 10] == b'.?':
                return f'vt:{m.cstring(descriptor + 8)}+{m.dword(locator + 4):x}'
        text = m.cstring(rva)
        if text:
            return 'str:' + text
        if rva in m.relocations and depth == 0:
            return 'ptr:' + self.symbol(m.dword(rva), False, 1)
        return 'data:' + m.image[rva:rva + (8 if wide else 4)].hex()

    def listing(self, rules=None):
        lines = []
        for i in self.instructions:
            text = f'{i.mnemonic} {i.op_str}'.strip()
            wide = 'qword ptr' in text
            text = self.pattern.sub(lambda match: self.symbol(int(match.group(), 16), wide), text)
            lines.append(rules.apply(text) if rules else text)
        return lines


class Rules:
    """The layout translation of an earlier-game listing: field displacements (single values and ranges), virtual
    slots (a map and a shift from a first slot), literal text (the first matching pair applies) and the filmstrip
    class rename. Displacements on esp are never translated."""

    def __init__(self, fields=None, ranges=(), slots=None, shift=None, text=(), film=False):
        self.fields, self.ranges, self.slots = dict(fields or {}), tuple(ranges), dict(slots or {})
        self.shift, self.text, self.film = shift, tuple(text), film

    def __add__(self, other):
        return Rules({**self.fields, **other.fields}, self.ranges + other.ranges, {**self.slots, **other.slots},
                     self.shift or other.shift, self.text + other.text, self.film or other.film)

    def field(self, value):
        if value in self.fields:
            return self.fields[value]
        for low, high, delta in self.ranges:
            if low <= value <= high:
                return value + delta
        return value

    def apply(self, line):
        call = SLOT_CALL.fullmatch(line)
        if call:
            slot = int(call.group(2), 16)
            if slot in self.slots:
                slot = self.slots[slot]
            elif self.shift and slot >= self.shift[0]:
                slot += self.shift[1]
            line = f'{call.group(1)} dword ptr [{line.split("[", 1)[1].split(" ")[0]} + {slot:#x}]'
        else:
            line = FIELD.sub(lambda m: m.group(0) if m.group(0).startswith('[esp ')
                             else f'{m.group(1)} {m.group(2)} {self.field(int(m.group(3), 16)):#x}]', line)
        for old, new in self.text:
            if old in line:
                line = line.replace(old, new, 1)
                break
        if self.film:
            line = line.replace('Filmstrip@@', 'Petz5Filmstrip@@').replace('Petz5Petz5', 'Petz5')
        return line


def skeleton(lines):
    """Calls in order (a register call through a loaded import is that import; a call through a table is its slot),
    then every immediate other than 0 and every field displacement on a register other than esp, with its count."""
    calls, constants, fields, loaded = [], Counter(), Counter(), {}
    for line in lines:
        mnemonic, _, operands = line.partition(' ')
        if mnemonic == 'mov' and re.fullmatch(r'e[a-z]{2}, dword ptr \[imp:[^\]]*\]', operands):
            loaded[operands[:3]] = operands[5:]
        elif re.match(r'e[a-z]{2}, ', operands):
            loaded.pop(operands[:3], None)
        if mnemonic == 'call' or (mnemonic == 'jmp' and not re.fullmatch(r'L[0-9]+', operands)):
            target = operands
            if re.fullmatch(r'e[a-z]{2}', target) and target in loaded:
                target = loaded[target]
            elif re.fullmatch(r'dword ptr \[e[a-z]{2} \+ (0x[0-9a-f]+|[0-9])\]', target):
                target = 'vslot ' + target[target.index(' + ') + 3:-1]
            elif re.fullmatch(r'dword ptr \[e[a-z]{2}\]', target):
                target = 'vslot 0'
            calls.append(f'C {mnemonic} {target}')
            continue
        parts = operands.split(', ') if operands else []
        for part in parts:
            if (re.fullmatch(r'-?(0x[0-9a-f]+|[0-9]+)', part) and part != '0' and mnemonic != 'ret'
                    and not (mnemonic in ('add', 'sub') and parts[0] == 'esp')):
                constants[part] += 1
            elif re.match(r'(str|vt|fn|eh|code|td):', part):
                constants[part] += 1
            else:
                found = re.search(r'(data|ptr|td):[^\]]*', part)
                if found:
                    constants[found.group()] += 1
            for base, sign, value in re.findall(r'\[(e[a-z]{2}) ([+-]) (0x[0-9a-f]+|[0-9]+)\]', part):
                if base != 'esp':
                    fields[f'{sign} {value}'] += 1
    return calls + [f'K {k} x{n}' for k, n in constants.items()] + [f'F {f} x{n}' for f, n in fields.items()]


def compare(earlier, later, rules):
    """None when the translated listings are equal, else (removed, added): the sorted skeleton differences."""
    old, new = earlier.listing(rules), later.listing()
    if old == new:
        return None
    a, b = Counter(skeleton(old)), Counter(skeleton(new))
    return sorted((a - b).elements()), sorted((b - a).elements())


def evidence(test, executables, rows):
    """Each layout value is proven by a body both executables export: (earlier export, earlier instruction bytes,
    Petz 5 export, Petz 5 instruction bytes), each found in the first 0x200 bytes of its body."""
    earlier, later = executables
    for old_name, old_bytes, new_name, new_bytes in rows:
        with test.subTest(export=old_name):
            test.assertIn(bytes.fromhex(old_bytes), earlier.data(earlier.address[old_name], 0x200))
            test.assertIn(bytes.fromhex(new_bytes), later.data(later.address[new_name], 0x200))


def flh_groups(header):
    """Groups of an FLH 101 header: a named frame starts one, a frame with flag 4 ends it. (name, frames, bounds of the
    first frame as left, top, right, bottom)."""
    count = struct.unpack_from('<H', header, 4)[0]
    groups, current = [], None
    for index in range(count):
        record = header[12 + 40 * index:52 + 40 * index]
        if current is None:
            current = [record[16:32].split(b'\0')[0].decode('ascii'), 0, struct.unpack_from('<4h', record, 0)]
            groups.append(current)
        current[1] += 1
        if struct.unpack_from('<I', record, 32)[0] & 4:
            current = None
    return [(name, frames, tuple(bounds)) for name, frames, bounds in groups]


def spr_groups(data):
    """Groups of an SPR resource: (name, frames, bounds of the first frame as left, top, right, bottom)."""
    count = struct.unpack_from('<I', data, 0)[0]
    result = []
    for index in range(count):
        at = 4 + 4 * count + struct.unpack_from('<I', data, 4 + 4 * index)[0]
        size = data[at]
        name = data[at + 1:at + 1 + size].decode('ascii')
        frames = struct.unpack_from('<I', data, at + size + 6)[0]
        left, top, _, _, height, width = struct.unpack_from('<4h2H', data, at + size + 10)
        result.append((name, frames, (left, top, left + width, top + height)))
    return result
