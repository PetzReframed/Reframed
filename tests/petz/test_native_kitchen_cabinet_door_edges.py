"""Original art and byte evidence for the Kitchen cabinet open-door drawing fix.

Sprite_Cabn::Draw 4e05b0 paints the open cabinet (AlpoSprite::Draw 4ac7e0 of
the DoorA frame, whose picture holds the interior and the open door) and only
then each stored toy's DrawAwayFrameTo (+2d4, 4ebd50), which passes the toy's
own draw rect as both rect and clip. The cells come from the rectangular ToyzA.
This test recomputes, from the original Kitchen.env art, the door's inner edge
for every ToyzA row and pins DOOR_EDGES in web/petz/native-kitchen-cabinet.js.
"""
import os, re, struct, unittest
from pathlib import Path
import pefile

GAME = os.environ.get('PETZ_GAME_DIR', '')
SOURCE = Path(__file__).parents[2] / 'web' / 'petz' / 'native-kitchen-cabinet.js'


def sequences(data):
    """SPR groups: name -> (left, top, width, height, pixels) of the first frame; pixels are BGR or None."""
    count = struct.unpack_from('<I', data)[0]; base = 4 + count * 4
    offsets = list(struct.unpack_from(f'<{count}I', data, 4)) + [len(data) - base]
    out = {}
    for start, end in zip(offsets, offsets[1:]):
        seq = data[base + start:base + end]; n = seq[0]; name = seq[1:1 + n].decode('ascii')
        frames = struct.unpack_from('<I', seq, n + 6)[0]; payload = n + 10 + frames * 24 + 4
        left, top, _, _, height, width, offset, _, mode = struct.unpack_from('<hhhhHHIII', seq, n + 10)
        cursor = payload + offset; size = struct.unpack_from('<I', seq, cursor)[0]; stop = cursor + size; cursor += 4
        pixels = [None] * (width * height); at = 0
        while cursor < stop:  # 43a970 runs: high bit skips, otherwise literal (mode 2: BGR triples)
            command = seq[cursor]; cursor += 1; run = (command & 0x7f) or 128
            if not command & 0x80:
                step = 3 if mode == 2 else 1
                pixels[at:at + run] = [bytes(seq[cursor + i * step:cursor + i * step + step]) for i in range(run)]
                cursor += run * step
            at += run
        out[name] = (left, top, width, height, pixels[:width * height])
    return out


def door_edges(art):
    """Per ToyzA row, the door's inner-edge pixel: scanning from the door side within 16 pixels of
    ToyzA's door-side edge, the innermost transparent or black (010101) pixel with door pixels beyond it."""
    left, top, width, height, pixels = art['DoorA']
    rect = lambda k: (art[k][0], art[k][1], art[k][0] + art[k][2], art[k][1] + art[k][3])
    shut, toyz = rect('ShutA'), rect('ToyzA')
    door_left = shut[0] + shut[2] < toyz[0] + toyz[2]
    at = lambda x, y: pixels[(y - top) * width + x - left] if left <= x < left + width else None
    edge = lambda x, y: at(x, y) is None or at(x, y) == b'\x01\x01\x01'
    rows = []
    for y in range(toyz[1], toyz[3]):
        if door_left:
            xs = [x for x in range(left, toyz[0] + 16) if edge(x, y) and any(at(z, y) is not None for z in range(left, x))]
            rows.append(max(xs) - left if xs else None)
        else:
            xs = [x for x in range(toyz[2] - 16, left + width) if edge(x, y) and any(at(z, y) is not None for z in range(x + 1, left + width))]
            rows.append(min(xs) - left if xs else None)
    return door_left, toyz[1] - top, rows


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class KitchenCabinetDoorEdges(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        env = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'Kitchen.env'))
        cls.art = {}
        for entry in env.DIRECTORY_ENTRY_RESOURCE.entries:
            if str(entry.name) != 'SPR':
                continue
            for item in entry.directory.entries:
                name = str(item.name)
                if name.startswith('KITCHEN_CABINET'):
                    data = item.directory.entries[0].data.struct
                    cls.art[name[-1]] = sequences(env.get_data(data.OffsetToData, data.Size))
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))

    def table(self):
        text = SOURCE.read_text(encoding='utf-8')
        body = re.search(r'const DOOR_EDGES=\[(.*?)\];', text, re.S).group(1)
        rows = []
        for item in re.split(r',(?=null|\[\d,\d+,\[)', body.replace('\n', '').replace(' ', '')):
            if item == 'null':
                rows.append(None); continue
            numbers = [int(n) for n in re.findall(r'-?\d+', item)]
            side, first, runs = numbers[0], numbers[1], numbers[2:]
            xs = []
            for x, count in zip(runs[::2], runs[1::2]):
                xs += [x] * count
            rows.append((bool(side), first, xs))
        return rows

    def test_door_edges_match_the_original_art(self):
        table = self.table()
        self.assertEqual(len(table), 5)
        for index, letter in enumerate('ABCDE'):
            door_left, first, rows = door_edges(self.art[letter])
            if all(x is None for x in rows):
                self.assertIsNone(table[index], letter); continue
            self.assertNotIn(None, rows, letter)
            self.assertEqual(table[index], (door_left, first, rows), letter)

    def test_cells_reach_under_the_open_door_in_c_d_and_e(self):
        # Rows where ToyzA's door-side edge lies past the door's inner edge. B's five rows (324-328)
        # are below every cell's toy bottom (cell bottom - 5), so only C, D and E can show the fault.
        reach = {}
        for letter in 'ABCDE':
            door_left, first, rows = door_edges(self.art[letter])
            art = self.art[letter]; left = art['DoorA'][0]
            toyz_left, toyz_right = art['ToyzA'][0] - left, art['ToyzA'][0] + art['ToyzA'][2] - left
            reach[letter] = sum(1 for x in rows if x is not None and (x >= toyz_left if door_left else x < toyz_right))
        self.assertEqual(reach, {'A': 0, 'B': 5, 'C': 30, 'D': 125, 'E': 51})

    def test_draw_paints_the_cabinet_then_unclipped_toy_away_frames(self):
        import capstone  # only this test disassembles; check helpers import this module without it
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        code = self.exe.get_data(0x4e05b0 - 0x400000, 318)
        calls = [f'{i.mnemonic} {i.op_str}' for i in md.disasm(code, 0x4e05b0) if i.mnemonic == 'call']
        self.assertLess(calls.index('call 0x4ac7e0'), calls.index('call dword ptr [edx + 0x2d4]'))
        away = [f'{i.mnemonic} {i.op_str}' for i in md.disasm(self.exe.get_data(0x4ebd50 - 0x400000, 84), 0x4ebd50)]
        # DrawFilmstripImage(frame, port, &rect, &rect, 0xfd): the toy's own rect is also its clip.
        self.assertIn('push 0xfd', away)
        self.assertEqual(sum(1 for line in away if line.startswith('lea') and 'esp' in line), 2)


if __name__ == '__main__':
    unittest.main()
