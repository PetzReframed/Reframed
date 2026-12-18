"""Compare what a Babyz page's baby feels, and the face it makes of it, with a supplied Babyz installation.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_emotions`. `Original` runs single routines
of `Babyz.exe` instruction by instruction, with numbers of the test in place of `rand`, and the cases compare them with
the functions of `web/babyz/entry-playback.mjs` and with the numbers that its comments and the section The emotions of
`babyz/live-drawing.md` cite.
"""
import json
import operator
import os
from pathlib import Path
import random
import shutil
import struct
import subprocess
import unittest

from server.petz.assets import AssetError, PeFile

ROOT = Path(__file__).resolve().parents[2]
GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
NODE = os.environ.get("NODE") or shutil.which("node")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The import of rand, the routine that draws from a range, the constructor of an EmotionToken with its values, and the
# routines that take memory, give it back and fill it.
RAND, RAND2, EMOTION_TOKEN, NEW, DELETE, MEMSET = 0x6c842c, 0x4f9165, 0x5a24f0, 0x4a0ca4, 0x4a0cb5, 0x6b4fa8
# The globals that name the cursor, the player's sprite, and the empty sprite.
CURSOR, EMPTY = 0x7c71a0, 0x7c8c10
REGISTERS = ("eax", "ecx", "edx", "ebx", "esp", "ebp", "esi", "edi")
LOW = {"al": "eax", "cl": "ecx", "dl": "edx", "bl": "ebx"}
CONDITIONS = {"e": operator.eq, "ne": operator.ne, "l": operator.lt, "le": operator.le, "g": operator.gt,
              "ge": operator.ge, "s": operator.lt, "ns": operator.ge, "a": operator.gt, "ae": operator.ge,
              "b": operator.lt, "be": operator.le}
# The places of the test's objects, above the executable's image.
STACK, RETURN, HEAP = 0x2000000, 0x2100000, 0x3000000
BABY, PLAYER, NOTHING, TOY, MANAGER, OUT = (HEAP + 0x10000 * i for i in range(6))
SPRITES = {PLAYER: "player", NOTHING: None, TOY: "toy"}


def signed(value, size=4):
    bits = 8 * size
    return (value & (1 << bits) - 1 ^ 1 << bits - 1) - (1 << bits - 1)


class Original:
    """Runs routines of the executable: integer instructions on registers and on memory, kept in aligned double words,
    which the image gives until the code writes them. `hooks` answers the routine at an address instead of running it,
    with its result and the number of arguments it takes off the stack."""

    def __init__(self, exe, decoder):
        self.exe, self.decoder, self.code = exe, decoder, {}
        self.reset()

    def reset(self):
        self.memory, self.registers = {}, dict.fromkeys(REGISTERS, 0)
        self.registers["esp"] = self.registers["ebp"] = STACK
        self.compared, self.carry, self.words, self.heap = (0, 0, 4), False, [], OUT + 0x10000
        self.hooks = {self.read(RAND): lambda: (self.words.pop(0), 0), NEW: self.allocate, DELETE: lambda: (0, 0),
                      MEMSET: self.fill}
        # XTSmartPtr links itself into the list of its sprite, whose head, at 4 and 8, starts as a ring of one.
        for sprite in SPRITES:
            self.write(sprite + 4, sprite)
            self.write(sprite + 8, sprite)
        self.write(CURSOR, PLAYER)
        self.write(EMPTY, NOTHING)
        self.write(BABY, BABY_VTABLE)

    def argument(self, index):
        return self.read(self.registers["esp"] + 4 * index)

    def allocate(self):
        self.heap += 0x10000
        return self.heap, 0

    def fill(self):
        place, value, size = map(self.argument, (1, 2, 3))
        for offset in range(size):
            self.write(place + offset, value, 1)
        return place, 0

    def image(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def read(self, address, size=4):
        place = address & ~3
        if address + size > place + 4:
            return sum(self.read(address + i, 1) << 8 * i for i in range(size))
        if place not in self.memory:
            try:
                self.memory[place] = struct.unpack("<I", self.image(place, 4))[0]
            except AssetError:
                self.memory[place] = 0
        return self.memory[place] >> 8 * (address & 3) & (1 << 8 * size) - 1

    def write(self, address, value, size=4):
        place, shift, mask = address & ~3, 8 * (address & 3), (1 << 8 * size) - 1
        if address + size > place + 4:
            raise AssertionError(f"unaligned write at {address:#x}")
        self.memory[place] = self.read(place) & ~(mask << shift) | (value & mask) << shift

    def push(self, value):
        self.registers["esp"] -= 4
        self.write(self.registers["esp"], value)

    def pop(self):
        self.registers["esp"] += 4
        return self.read(self.registers["esp"] - 4)

    def place(self, item, operand):
        memory = operand.mem
        name = item.reg_name
        return (memory.disp + (self.registers[name(memory.base)] if memory.base else 0) +
                (self.registers[name(memory.index)] * memory.scale if memory.index else 0)) & 0xffffffff

    def get(self, item, operand):
        if operand.type == 1:
            name = item.reg_name(operand.reg)
            return self.registers[LOW[name]] & 0xff if name in LOW else self.registers[name]
        if operand.type == 2:
            return operand.imm & (1 << 8 * operand.size) - 1
        return self.read(self.place(item, operand), operand.size)

    def put(self, item, operand, value):
        if operand.type == 3:
            self.write(self.place(item, operand), value, operand.size)
            return
        name = item.reg_name(operand.reg)
        if name in LOW:
            self.registers[LOW[name]] = self.registers[LOW[name]] & ~0xff | value & 0xff
        else:
            self.registers[name] = value & 0xffffffff

    def holds(self, condition):
        left, right, size = self.compared
        if condition not in ("a", "ae", "b", "be"):
            left, right = signed(left, size), signed(right, size)
        return CONDITIONS[condition](left, right)

    def call(self, routine, *arguments, this=0):
        """A routine's result, with `this` in ecx as a member function takes it."""
        for argument in reversed(arguments):
            self.push(argument)
        self.push(RETURN)
        self.registers["ecx"] = this
        self.run(routine, RETURN)
        return self.registers["eax"]

    def run(self, address, *ends):
        """Runs from `address` until it comes to one of `ends`, which it answers with."""
        while address not in ends:
            if address in self.hooks:
                self.registers["eax"], taken = self.hooks[address]()
                address = self.pop()
                self.registers["esp"] += 4 * taken
                continue
            if address not in self.code:
                self.code[address] = next(self.decoder.disasm(self.image(address, 15), address))
            address = self.step(self.code[address])
        return address

    def step(self, item):
        name, operands, following = item.mnemonic, item.operands, item.address + item.size
        values = [self.get(item, operand) for operand in operands] if name != "lea" else []
        if name == "mov":
            self.put(item, operands[0], values[1])
        elif name == "lea":
            self.put(item, operands[0], self.place(item, operands[1]))
        elif name == "push":
            self.push(values[0])
        elif name == "pop":
            self.put(item, operands[0], self.pop())
        elif name in ("add", "sub", "xor", "and", "or", "shl", "sar"):
            left = signed(values[0], operands[0].size) if name == "sar" else values[0]
            act = {"sub": operator.sub, "add": operator.add, "xor": operator.xor, "and": operator.and_,
                   "or": operator.or_, "shl": operator.lshift, "sar": operator.rshift}[name]
            self.put(item, operands[0], act(left, values[1]))
            self.compared = (self.get(item, operands[0]), 0, operands[0].size)
        elif name in ("inc", "dec"):
            self.put(item, operands[0], values[0] + (1 if name == "inc" else -1))
            self.compared = (self.get(item, operands[0]), 0, operands[0].size)
        elif name == "neg":
            self.carry = values[0] != 0
            self.put(item, operands[0], -values[0])
        elif name == "sbb":
            self.put(item, operands[0], values[0] - values[1] - self.carry)
        elif name == "imul":
            left, right = values[-2:]
            self.put(item, operands[0], signed(left) * signed(right))
        elif name == "cdq":
            self.registers["edx"] = 0xffffffff if signed(self.registers["eax"]) < 0 else 0
        elif name == "idiv":
            whole = signed(self.registers["edx"] << 32 | self.registers["eax"], 8)
            quotient = int(whole / signed(values[0]))
            self.registers["eax"] = quotient & 0xffffffff
            self.registers["edx"] = whole - quotient * signed(values[0]) & 0xffffffff
        elif name == "cmp":
            self.compared = (*values, operands[0].size)
        elif name == "test":
            self.compared = (values[0] & values[1], 0, operands[0].size)
        elif name.startswith("set"):
            self.put(item, operands[0], int(self.holds(name[3:])))
        elif name == "call":
            self.push(following)
            return values[0]
        elif name == "ret":
            back = self.pop()
            self.registers["esp"] += values[0] if values else 0
            return back
        elif name == "jmp" or name.startswith("j") and self.holds(name[1:]):
            return values[0]
        elif not name.startswith("j"):
            raise AssertionError(f"{item.address:#x}: {name} {item.op_str}")
        return following

    def token(self, address):
        """An EmotionToken: its emotion, the two sprites it is about, its priority and strength, the updates it still
        lasts, what each update takes off them and whether it must come first. The arguments of the constructor lie at
        the same places of the stack."""
        row = [self.read(address + 4 * i) for i in range(15)]
        return (signed(row[1]), SPRITES.get(row[5], row[5]), SPRITES.get(row[9], row[9]), *map(signed, row[10:14]),
                row[14] & 0xff)


# The page's side of the cases: one list of emotions, the operations in order and what each leaves.
PAGE = """
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const {addEmotion, expressionLayers, expressionOf, removeEmotion, stepEmotions} =
  await import(pathToFileURL(process.argv[1]));
const found = [], list = [], kept = [];
let shown = null;
for (const [act, given] of JSON.parse(readFileSync(0, "utf8"))) {
  let answer = null;
  if (act === "add") {
    const token = addEmotion(list, given);
    kept.push(token);
    answer = list.indexOf(token);
  } else if (act === "layers") {
    const words = [...given.words];
    const [brows, eyes, mouth] = expressionLayers(given.expression, given.tired, () => words.shift());
    answer = [brows, mouth, eyes, words.length];
  } else if (act === "remove") removeEmotion(list, kept[given]);
  else if (act === "update") stepEmotions(list);
  else {
    const now = expressionOf(list, given.cries || given.energy < 10 || given.fullness < 10), words = [...given.words];
    if (!given.special && !shown?.every((value, i) => value === now[i])) {
      shown = now;
      const [brows, eyes, mouth] = expressionLayers(now, given.tired, () => words.shift());
      answer = {now, layers: [mouth, brows, eyes], left: words.length};
    }
  }
  found.push([answer, list.map(token => [token.emotion, token.about, token.priority, token.strength, token.updates])]);
}
console.log(JSON.stringify(found));
"""


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the baby's emotions.")
class InstalledEmotionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        decoder.detail = True
        cls.original = Original(PeFile(Path(GAME_DIR) / "Babyz.exe"), decoder)

    def setUp(self):
        self.original.reset()

    def slot(self, offset):
        return self.original.read(BABY_VTABLE + offset)

    def page(self, operations):
        done = subprocess.run([NODE, "--input-type=module", "-e", PAGE, str(ROOT / "web/babyz/entry-playback.mjs")],
                              input=json.dumps(operations), cwd=ROOT, capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(done.returncode, 0, done.stderr)
        return json.loads(done.stdout)

    def manager(self):
        """An EmotionManager of the baby's, as InitBabySprite makes it, without its debugging window."""
        original = self.original
        original.call(0x5a2964, this=MANAGER)
        original.hooks[0x5a31a5] = lambda: (0, 0)
        original.call(0x5a2b6c, BABY, this=MANAGER)
        original.write(BABY + 0x4600, MANAGER)

    def kept(self):
        """The manager's tokens up to the first empty one."""
        first, tokens = self.original.read(MANAGER + 0x14), []
        while len(tokens) < 30 and (token := self.original.token(first + 0x40 * len(tokens)))[0] != -1:
            tokens.append(token)
        return tokens

    @unittest.skipUnless(NODE, "Node.js is needed to run the page's modules.")
    def test_the_list_and_the_face_follow_the_original(self):
        # AddEmotion, DeleteEmotionByID, UpdateEmotions and HandleFacialExpressions run on one list of emotions with the
        # page's functions beside them.
        original, rng = self.original, random.Random(5)
        self.manager()
        brain, asked = {}, []
        original.hooks[self.slot(0x84c)] = lambda: (brain[original.argument(2)], 2)
        original.hooks[self.slot(0x868)] = lambda: (brain["special"], 0)
        original.hooks[self.slot(0x9d8)] = lambda: (brain["tired"], 0)
        original.hooks[self.slot(0x58c)] = lambda: (asked.append(original.argument(1)) or 0, 1)
        sprites = {name: address for address, name in SPRITES.items()}
        operations, expected, ids = [], [], []
        for _ in range(1000):
            act, answer = rng.choices(("add", "remove", "update", "face"), (4, 1, 6, 5))[0], None
            if act == "add":
                given = {"emotion": rng.randrange(12), "about": rng.choice((None, "player", "toy")),
                         "priority": rng.choice((50, 75, 75, 100)), "strength": rng.choice((1, 25, 50, 75, 100)),
                         "updates": rng.choice((None, 1, 3, 14, 28))}
                stays = given["updates"] is None
                original.call(0x5a2498, this=OUT)
                for offset, value in ((4, given["emotion"]), (0x14, sprites[given["about"]]), (0x24, NOTHING),
                                      (0x28, given["priority"]), (0x2c, given["strength"]),
                                      (0x30, 1 if stays else given["updates"]), (0x34, 2 if stays else 1),
                                      (0x38, int(stays))):
                    original.write(OUT + offset, value)
                ids.append(original.call(0x5a2ced, OUT, this=MANAGER))
                first = original.read(MANAGER + 0x14)
                places = [original.read(first + 0x40 * i + 0x3c) for i in range(len(self.kept()))]
                answer = places.index(ids[-1]) if signed(ids[-1]) != -1 else -1
            elif act == "remove":
                if not ids:
                    continue
                given = rng.randrange(len(ids))
                original.call(0x5a30a6, ids[given], this=MANAGER)
            elif act == "update":
                given = None
                original.call(0x5a2c10, this=MANAGER)
            else:
                given = {"cries": rng.random() < .1, "energy": rng.choice((0, 9, 10, 50, 50)),
                         "fullness": rng.choice((9, 10, 50, 50)), "tired": rng.choice((0, 0, 20, 50, 100)),
                         "special": rng.random() < .1, "words": [rng.randrange(0x8000) for _ in range(5)]}
                original.write(BABY + 0x5490, 0 if given["cries"] else -1)
                brain = {0: given["fullness"], 1: given["energy"], "tired": given["tired"],
                         "special": int(given["special"])}
                original.words = list(given["words"])
                asked.clear()
                original.call(self.slot(0x864), this=BABY)
                if asked:
                    now = [original.read(BABY + 0x547c), signed(original.read(BABY + 0x5480))]
                    answer = {"now": now, "layers": asked[:], "left": len(original.words)}
            operations.append([act, given])
            rows = [[emotion, about, priority, strength, None if decay == 2 else lasts]
                    for emotion, about, _, priority, strength, lasts, decay, _ in self.kept()]
            expected.append([answer, rows])
        self.assertGreater(max(len(rows) for _, rows in expected), 2)
        self.assertGreater(len({row[0][0] for _, row in expected if row}), 9)
        for number, (found, wanted) in enumerate(zip(self.page(operations), expected, strict=True)):
            self.assertEqual(found, wanted, f"{number}: {operations[number]}")

    @unittest.skipUnless(NODE, "Node.js is needed to run the page's modules.")
    def test_every_expression_asks_for_the_layers_of_the_original(self):
        # GetLayersForFacialExpression for each type, on both sides of each strength it tests, for three tired levels.
        # It answers through the addresses it gets for the brows, the mouth and the eyes.
        original, rng, operations, expected, tired = self.original, random.Random(7), [], [], [0]
        original.hooks[self.slot(0x9d8)] = lambda: (tired[0], 0)
        for kind in range(15):
            for strength in (1, 29, 30, 49, 50, 59, 60, 89, 90, 99, 100):
                for tired[0] in (0, 40, 100):
                    words = [rng.randrange(0x8000) for _ in range(4)]
                    original.words = words[:]
                    original.call(self.slot(0x874), kind, strength, OUT, OUT + 4, OUT + 8, this=BABY)
                    operations.append(["layers", {"expression": [kind, strength], "tired": tired[0], "words": words}])
                    expected.append([*(original.read(OUT + 4 * i) for i in range(3)), len(original.words)])
        for (_, given), (found, _), wanted in zip(operations, self.page(operations), expected, strict=True):
            self.assertEqual(found, wanted, given)

    def test_the_mood_stays_as_the_manager_starts_it(self):
        # InitEmotions sets the mood to 10 and its second number to 0, which give expression 13 of strength 10.
        self.manager()
        self.assertEqual([self.original.read(MANAGER + offset) for offset in (0xc, 0x10)], [10, 0])
        self.original.call(self.slot(0x870), OUT, 10, 0, this=BABY)
        self.assertEqual([self.original.read(OUT), self.original.read(OUT + 4)], [13, 10])

    def felt(self, start, baby=0, percents=(), given=None, skip=RETURN):
        """Runs a routine from `start` to the constructor of an EmotionToken, or to `skip`. `baby` is the local that
        holds the baby, `percents` the numbers its percent draws give and `given` what memory holds by its address. A
        draw from a range gives its lowest number. Answers with the token, None for `skip`, with the ranges drawn and
        with the ids of the tokens it deleted."""
        original = self.original
        original.reset()
        self.manager()
        ranges, gone = [], []

        def draw():
            ranges.append((original.argument(1), original.argument(2)))
            return original.argument(1), 0
        original.hooks[RAND2] = draw
        original.hooks[0x5a30a6] = lambda: (gone.append(original.argument(1)) or 0, 1)
        original.hooks[self.slot(0x8e8)] = lambda: (0, 1)
        original.registers.update(ebp=STACK, esp=STACK - 0x8000)
        for address, value in {STACK + baby: BABY, **(given or {})}.items():
            original.write(address, value)
        original.words = [4 * percent for percent in percents]
        ended = original.run(start, EMOTION_TOKEN, skip)
        self.assertEqual(original.words, [], hex(start))
        return original.token(original.registers["esp"]) if ended == EMOTION_TOKEN else None, ranges, gone

    def test_each_place_gives_the_baby_its_emotion(self):
        # Each row: the start, the local that holds the baby, the percents drawn and what memory holds, and then the
        # emotion, the sprite it is about, its priority, its strength, its seconds, None for one that stays, and the
        # ranges drawn in order. Every emotion names the empty sprite as the second it is about.
        strength, plan = (25, 75), HEAP + 0x80000
        carried, reached = ({place + 4: place, place + 8: place, place + 0xc: TOY, STACK + 0xc: plan}
                            for place in (BABY + 0x5400, plan + 8))
        rows = [
            # InitBabySprite.
            (0x586583, 0, (), {}, 0, "player", 75, 25, 2, [(2, 6), strength]),
            # SetCryingStage at stage 0.
            (0x52edd5, 0, (), {STACK + 8: 0}, 1, None, 100, 50, None, []),
            # The hand picks the baby up, and the baby falls asleep in it.
            (0x53a4cc, 0, (49,), {}, 0, "player", 75, 25, 2, [(2, 4), strength]),
            (0x53a4cc, 0, (50,), {}, 0, "player", 75, 25, 3, [(3, 10), strength]),
            (0x53ee78, -0x60, (), {}, 10, None, 75, 100, None, []),
            # HandleSleepCues for action 566, HandleSleepScripts for a baby asleep, and BabyStateSleep for a sleepy one.
            (0x53e695, -0x60, (), {BABY + 0x5420: 566}, 10, None, 75, 50, None, []),
            (0x53ec64, -0x7c, (49,), {}, 11, None, 75, 100, None, []),
            (0x53ec64, -0x7c, (50,), {}, None),
            (0x564a41, -0x14, (), {}, 11, None, 75, 100, None, []),
            # The baby picks a toy up.
            (0x55cb76, -0x18, (49,), carried, 0, "toy", 75, 25, 2, [(2, 4), strength]),
            (0x55cb76, -0x18, (50,), carried, None),
            # Plan 28 as it starts, as the baby used the diaper and 30 updates into step 9.
            (0x5727d8, 0, (), {}, 9, None, 75, 50, None, []),
            (0x572b7e, -0x14, (), reached, 0, None, 75, 100, 3, [(3, 8)]),
            (0x572d58, -0x14, (), reached, 0, None, 75, 100, 3, [(3, 8)]),
            # Plan 29 as it starts, and once its reach took more than seven seconds.
            (0x5733e1, 0, (), reached, 4, "toy", 75, 50, None, []),
            (0x57363a, 0, (49,), reached, 2, "toy", 75, 25, 2, [(2, 4)]),
            (0x57363a, 0, (50,), reached, 2, "toy", 75, 25, 3, [(3, 10)]),
            # Step 12 of plan 41, after a throw at a target, for a plan whose flag at +0x2c is clear.
            (0x579177, -0x14, (), {STACK + 0xc: plan}, 0, None, 75, 100, 3, []),
            # The tickling as it starts and as it ends, and BabyStateMayEndTickling.
            (0x5cce9f, 0, (), {}, 0, "player", 75, 25, None, [strength]),
            (0x5cd04f, 0, (), {}, 0, "player", 50, 25, 4, [(4, 10)]),
            (0x5cde88, 0, (), {}, 4, "player", 75, 25, None, [strength]),
            # HandleDisciplined: the first times, and later in place of a cry.
            (0x5cf8ff, 0, (), {}, 7, None, 75, 25, 3, [(3, 5)]),
            (0x5cfaaf, -0x238, (49,), {STACK + 8: PLAYER}, 2, "player", 75, 25, 2, [(2, 4)]),
            (0x5cfaaf, -0x238, (50,), {STACK + 8: PLAYER}, 2, "player", 75, 25, 3, [(3, 10)]),
        ]
        skips = {0x53ec64: 0x53ee48, 0x55cb76: 0x55cd5f}
        for start, baby, percents, given, emotion, *rest in rows:
            with self.subTest(start=hex(start), percents=percents):
                found, drawn, _ = self.felt(start, baby, percents, given, skips.get(start, RETURN))
                if emotion is None:
                    self.assertEqual((found, drawn), (None, []))
                    continue
                about, priority, strong, seconds, ranges = rest
                updates = (1, 2, 1) if seconds is None else (14 * seconds, 1, 0)
                self.assertEqual(found, (emotion, about, None, priority, strong, *updates))
                self.assertEqual(drawn, ranges)

    def test_the_last_emotion_of_a_state_goes_before_the_next_one(self):
        # The sleep in the hand, the sleep's cue and its scripts, the changing table and plan 28 keep the id of their
        # emotion and delete it first.
        plan = HEAP + 0x80000
        for start, baby, place in ((0x53ee78, -0x60, BABY + 0x7624), (0x53e695, -0x60, BABY + 0x7614),
                                   (0x53ec88, -0x7c, BABY + 0x7614), (0x5c5043, -0x3c, BABY + 0x761c),
                                   (0x572b7e, -0x14, plan + 0x50)):
            with self.subTest(start=hex(start)):
                given = {place: 77, STACK + 0xc: plan, BABY + 0x5420: 566}
                found, _, gone = self.felt(start, baby, (0,) if start == 0x5c5043 else (), given)
                self.assertIsNotNone(found)
                self.assertEqual(gone, [77])

    def test_the_place_the_baby_sits_in_draws_its_emotion(self):
        # The changing table, the high chair and the crib: a baby that cries with the state's action gets emotion 2 at a
        # 50 percent chance, else 1, with strength rand2(1, 30), and any other emotion 0 at a 75 percent chance, with
        # strength rand2(1, 100). It stays until the state takes it away.
        for start, baby, action, skip in ((0x5c5064, -0x3c, 633, 0x5c532f), (0x5c740c, -0x48, 631, 0x5c76e2),
                                          (0x5c8ad6, -0x28, 628, 0x5c8da7)):
            for shown, percent, emotion, ranges in ((action, 49, 2, [(1, 30)]), (action, 50, 1, [(1, 30)]),
                                                    (433, 74, 0, [(1, 100)]), (433, 75, None, [])):
                with self.subTest(start=hex(start), shown=shown, percent=percent):
                    found, drawn, _ = self.felt(start, baby, (percent,), {BABY + 0x5420: shown}, skip)
                    self.assertEqual(found, None if emotion is None else (emotion, None, None, 75, 1, 1, 2, 1))
                    self.assertEqual(drawn, ranges)


if __name__ == "__main__":
    unittest.main()
