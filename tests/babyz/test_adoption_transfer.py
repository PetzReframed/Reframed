"""Read an in-memory stock transfer with the independent Python Babyz readers."""

from base64 import b64decode, b64encode
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import lnz_sections, numbers
from server.petz.textures import indexed_bitmap
from tests.babyz.test_adoption import AppearanceModule
from tests.babyz.test_baby_drawing import CU, HEAD, MASTER
from tools.babyz.adoption import APPEARANCES, AdoptionCode, adoption_appearance, parse_adoption_code
from tools.babyz.adoption_variants import adoption_cache_runs
from tools.babyz.care_fields import BODY, pod_offset, read_care_fields
from tools.babyz.clothing import CACHE_END, RECORD_SIZE, WHITE_DIAPER, saved_clothes
from tools.babyz.nursery_browser import (matching_saved_appearance, saved_baby_identity, saved_body_and_portraits,
                                        saved_development, saved_header_checksum)
from tools.babyz.save_layout import save_layout


# Only the identity comes back beside the save. All expected values come from the inputs below.
TRANSFER = """
import {randomBytes} from "node:crypto";
import {readFileSync} from "node:fs";
import {BABY_NAMES, memoryStorage} from "./tests/babyz/kept-baby-fixture.mjs";
import assert from "node:assert/strict";
import {savedBabyLayout, savedToyMatrix} from "./web/babyz/save-layout.mjs";
import {adoptionUuid, frameBabySave, readBabySaveParts, replaceBabyPortrait, separateBabyRetake}
  from "./web/babyz/save-copy.mjs";
import {babyHeadshot} from "./web/babyz/live-models.mjs";
import {adoptionSave} from "./web/babyz/adoption-save.mjs";
import {writeGameDib} from "./web/babyz/game-dib.mjs";
import {babyJustAteSomething} from "./web/babyz/meals.mjs";
import {editCareFields, readCareFields, transferFamiliarToys, transferFirstWords, transferPlaymates} from "./web/babyz/care-fields.mjs";
import {adoptionFile, importHouseBaby} from "./web/babyz/house-import.mjs";
import {HOUSE_SAVE_BYTES, keepBaby, readKeptBaby, ADOPTION_PREFIX, babyzClothesKey, babyzDevelopmentKey,
  babyzDiaperKey, babyzFamiliarKey, babyzFavoriteFoodKey,
  babyzFavoriteToyKey, babyzIllnessKey, babyzWordsKey} from "./web/babyz/storage.mjs";

const {cache, baby, progress, catalog, words, model} = JSON.parse(readFileSync(0, "utf8"));
baby.name = BABY_NAMES.kept;
const id = randomBytes(32).toString("hex");
const records = new Map([[ADOPTION_PREFIX + id, JSON.stringify(baby)]]);
for (const [field, key] of Object.entries({clothes: babyzClothesKey, development: babyzDevelopmentKey,
  diaper: babyzDiaperKey, familiar: babyzFamiliarKey, illness: babyzIllnessKey, favoriteFood: babyzFavoriteFoodKey,
  favoriteToy: babyzFavoriteToyKey, words: babyzWordsKey})) {
  if (field in progress) records.set(key(id), JSON.stringify(progress[field]));
}
const storage = {getItem: key => records.get(key) ?? null};
const matches = (...row) => words.some(word => JSON.stringify(row) === JSON.stringify(word));
const file = adoptionFile(storage, id, id, {textContent: JSON.stringify(catalog)}, matches, 1);
const data = JSON.parse(await file.text());

// Two palette entries in opposite corners distinguish a flipped or cropped DIB.
const portrait = new Uint8Array(1064 + 200 * 150), rgba = new Uint8Array(200 * 150 * 4);
const palette = new Uint8Array(1024);
palette.set([0, 0, 80, 0, 120, 0, 0, 0], 4);
// XDib::Load remaps index 253 on the display copy. The save must keep that index.
palette.set([0, 90, 0, 0], 253 * 4);
rgba.set([80, 0, 0, 255, 0, 90, 0, 255]);
rgba.set([0, 0, 120, 255], rgba.length - 4);
writeGameDib(portrait, 200, 150, rgba, palette);
const transfer = () => adoptionSave(data, {cache, portrait, catalog, words});
const save = transfer();
delete data.development.diaperClock;
const first = transfer(), at = savedBabyLayout(first).spotLists - 9;
const drawn = new DataView(first.buffer).getInt32(at, true);
assert.ok(drawn >= 2 * 840 && drawn <= 30 * 840 && drawn % 840 === 0);
data.development.diaperClock = {countdown: 0, time: 0};
const expired = transfer();
assert.equal(new DataView(expired.buffer).getInt32(at, true), 0);
assert.deepEqual(first.subarray(at + 9), expired.subarray(at + 9));
assert.deepEqual(first.subarray(0x320, 0x330), save.subarray(0x320, 0x330));
// Bring the transfer back into a clean house, have a meal and learn before leaving again.
const house = memoryStorage();
const fileCopy = new File([save], baby.name + ".baby");
const imported = await importHouseBaby(fileCopy, house, null, () => true);
keepBaby(house, id, {room: baby.room, save: imported.save});
const kept = readKeptBaby(house, id).save;
const care = readCareFields(kept), now = care.savedTime + 120;
const meal = babyJustAteSomething(care, 5, () => 199, now);
let changed = editCareFields(kept, {...meal, savedTime: now}, savedBabyLayout(kept).spotLists, {playedAt: now});
if (!words.length) {
  changed = transferFirstWords(changed, savedBabyLayout(changed), [[7, [3, 5], 40]], HOUSE_SAVE_BYTES);
} else {
  // Give the first toy a prior preference. The next introduction must leave it alone.
  const scores = savedToyMatrix(changed).values;
  const body = changed.slice(0x435, readBabySaveParts(changed).bodyEnd);
  const view = new DataView(body.buffer);
  view.setInt32(scores - 0x435 + 8, -42, true);
  // A saved color change on the first ball, a paint group and the upper lid.
  // The next ball has a value but no change marker.
  const at = 0xe10 - 0x435;
  body.set([1, 0], at);
  view.setInt32(at + 2, 8, true);
  body[at + 10] = 1;
  const groups = at + 10 + 645 + 4;
  body.fill(255, groups, groups + 15 * 4);
  view.setInt32(groups + 14 * 4, 9, true);
  view.setInt32(groups + 15 * 4 + 4, 22, true);
  view.setInt32(groups + 15 * 4 + 8, 35, true);
  const sessionId = new DataView(changed.buffer).getUint16(0, true);
  changed = frameBabySave({id, baby, sessionId, body, portrait});
}
changed = transferFamiliarToys(changed, [...progress.familiar, 142], HOUSE_SAVE_BYTES);
if (words.length) {
  const {materials} = savedBabyLayout(changed);
  assert.equal(materials.lid, 8);
  assert.deepEqual(materials.fills, [22]);
}
const peer = randomBytes(32).toString("hex");
const uuid = Buffer.from(adoptionUuid(peer)).toString("hex");
const encounters = new Map([[peer, {value: 72, lastInteraction: now, lastThrow: 0}]]);
const played = transferPlaymates(changed, new Map([[uuid, peer]]), encounters, HOUSE_SAVE_BYTES);
assert.equal(played.partial, false);
changed = played.bytes;
if (model) {
  // Retake only after the variable-length words, encounters and toy records have moved the portrait.
  const {materials, variationSeed} = savedBabyLayout(changed);
  const retake = babyHeadshot(model, {appearance: baby.appearance, seed: variationSeed, materials,
    outfit: progress.clothes, fatness: readCareFields(changed).fatness, spots: progress.illness.spots});
  const download = replaceBabyPortrait(changed, retake, HOUSE_SAVE_BYTES);
  const separated = separateBabyRetake(save, download, HOUSE_SAVE_BYTES);
  assert.deepEqual(separated.copy, changed);
  assert.deepEqual(separated.portrait, retake);
  assert.equal(typeof model.frames[1123].frame, "string");
  changed = download;
}
assert.deepEqual(readKeptBaby(house, id).save, save);
process.stdout.write(JSON.stringify([baby.name, ...[save, changed].map(bytes => Buffer.from(bytes).toString("base64"))]));
"""


PLAY_PAIR = r"""
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {memoryStorage} from "./tests/babyz/kept-baby-fixture.mjs";
import {readBabySave, replaceBabyPortrait, separateBabyRetake} from "./web/babyz/save-copy.mjs";
import {importHouseBaby} from "./web/babyz/house-import.mjs";
import {HOUSE_SAVE_BYTES} from "./web/babyz/storage.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {editCareFields, readCareFields, transferFirstWords, nativeWordMemory} from "./web/babyz/care-fields.mjs";
import {babyJustAteSomething} from "./web/babyz/meals.mjs";
import {practiceWord, speechMemory} from "./web/babyz/speech.mjs";

const {pair, dictionary, portrait} = JSON.parse(readFileSync(0, "utf8"));
const bytes = Uint8Array.from(Buffer.from(pair, "base64"));
const file = new File([bytes], readBabySave(bytes) + ".baby");
const {save} = await importHouseBaby(file, memoryStorage(), null, () => true);
assert.deepEqual(save, bytes);
const care = readCareFields(save), now = care.savedTime + 120;
const fed = babyJustAteSomething(care, 5, () => 199, now);
const layout = savedBabyLayout(save);
const meal = editCareFields(save, {...fed, savedTime: now}, layout.spotLists, {playedAt: now});
const {heard, concepts} = speechMemory(dictionary);
assert.ok(practiceWord(heard.values().next().value, 4).length);
const words = [...concepts.values()].flatMap(({alternatives}) =>
  alternatives.map(({id, phonemes, strength}) => [id, phonemes, strength]));
const played = transferFirstWords(meal, layout, words, HOUSE_SAVE_BYTES);
const {wordsAt, spotLists} = savedBabyLayout(played);
assert.deepEqual(nativeWordMemory(played, wordsAt, spotLists).read(played), words);
const photo = Uint8Array.from(Buffer.from(portrait, "base64"));
const download = replaceBabyPortrait(played, photo, HOUSE_SAVE_BYTES);
assert.deepEqual(separateBabyRetake(save, download, HOUSE_SAVE_BYTES), {copy: played, portrait: photo});
process.stdout.write(download);
"""


def paired(primary, dependent):
    """Exercise the original dependent branch using two independently generated saves."""
    layout = save_layout(primary)
    second = save_layout(dependent)
    body = (primary[BODY:layout["dependentFlag"].start] + b"\x01" +
            dependent[BODY:second["portraits"].start] + primary[layout["tail"]])
    header = bytearray(primary[:BODY])
    struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, saved_header_checksum(header))
    return bytes(header) + body + primary[layout["portraits"]] + dependent[second["portraits"].start + 9:]


class TransferChecks:
    def check_played_pair(self, primary, dependent, retake, dictionary):
        pair = paired(primary, dependent)
        _, (portrait,) = saved_body_and_portraits(retake)
        count = sum(len(entry["talk"]) for row in dictionary["concepts"] for entry in row["entries"])
        inputs = dict(pair=b64encode(pair).decode(), portrait=b64encode(portrait).decode(), dictionary=dictionary)
        played = subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", PLAY_PAIR],
                                cwd=Path(__file__).resolve().parents[2], input=json.dumps(inputs).encode(),
                                stdout=subprocess.PIPE, check=True, timeout=10).stdout
        before, after = save_layout(pair), save_layout(played)
        self.assertEqual(struct.unpack_from("<I", played[after["words"]])[0], count)
        self.assertEqual(read_care_fields(played).brains[1], read_care_fields(primary).brains[1] + 4)
        # The first baby's new words move the second baby but must not edit any of its records.
        self.assertGreater(after["dependent.pod"].start, before["dependent.pod"].start)
        self.assertEqual(played[after["dependent.pod"].start:after["portraits"].start],
                         pair[before["dependent.pod"].start:before["portraits"].start])
        self.assertEqual(saved_body_and_portraits(played)[1], (portrait, saved_body_and_portraits(dependent)[1][0]))
        return played

    def check_transfer(self, module, form, words, *, model=None):
        seed = 16777317
        care = dict(energy=61, fullness=75, fatness=64, sickness=15, medicine=11, illness=6, chickenPox=30,
                    lastMealTime=1000000001, savedTime=1000000123)
        baby = dict(version=1, room="Playroom", house=True, care=care, appearance=form, seed=seed,
                    loadType=3, initialFatness=35, dislikedFood=110, adoptedTime=999900000, playedAt=1000000077)
        clock = dict(countdown=711, time=1000000045)
        development = dict(stages=[6, 4, 3, 8], minutes=19, days=3, age=12, visits=8, day=123, diaperClock=clock)
        spots = "10100010001000101"
        catalog = {WHITE_DIAPER: dict(kind=1, art="Clot_DiaperWhite"),
                   "Yellow Socks": dict(kind=7, art="Clot_SocksYellow")}
        clothes = dict(worn=list(catalog), diaper=WHITE_DIAPER, socks="Yellow Socks")
        progress = dict(development=development, diaper=1, familiar=[138, 121], illness=dict(sick=True, spots=spots),
                        favoriteFood=114, favoriteToy=dict(concept=98, time=1000000082), clothes=clothes)
        if words:
            # One changed strength, plus an unpractised word in the complete dictionary.
            progress["words"] = words[:1]
        inputs = dict(cache=adoption_cache_runs(module), baby=baby, progress=progress, catalog=catalog, words=words,
                      model=model)
        result = subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", TRANSFER],
                                cwd=Path(__file__).resolve().parents[2], input=json.dumps(inputs), encoding="utf-8",
                                stdout=subprocess.PIPE, check=True, timeout=10)
        name, encoded, updated = json.loads(result.stdout)
        save = b64decode(encoded, validate=True)
        layout = save_layout(save)
        self.assertEqual(saved_baby_identity(save), (name, baby["loadType"]))
        self.assertEqual(save[0x430], 1)
        self.assertIn(struct.unpack_from("<H", save)[0], range(3000, 4000))
        code = parse_adoption_code(save[0x330:0x430].partition(b"\0")[0].decode("ascii"))
        self.assertEqual(code, AdoptionCode(form, seed, (), baby["initialFatness"], False))
        self.assertEqual(struct.unpack_from("<I", save, pod_offset(0x54))[0], seed)
        body, (portrait,) = saved_body_and_portraits(save)
        width, height, pixels, _ = indexed_bitmap(portrait)
        self.assertEqual((width, height, pixels[0], pixels[1], pixels[-1]), (200, 150, 1, 253, 2))

        appearance = matching_saved_appearance(body)
        self.assertIsNotNone(appearance)
        source = adoption_appearance(module, code)
        sections = lnz_sections(appearance)
        for key in ("project ball", "eyes"):
            self.assertEqual(list(map(numbers, sections[key])), list(map(numbers, source[key])))
        self.assertEqual([numbers(row)[5] for row in sections["ballz info"]],
                         [numbers(row)[5] for row in source["ballz info"]])
        self.assertEqual(saved_clothes(body, appearance), clothes["worn"])
        slots = save[layout["appearanceAndClothing"]]
        start = slots.index((appearance + CACHE_END) * 2) + 2 * (len(appearance) + len(CACHE_END))
        self.assertEqual(struct.unpack_from("<I", slots, start)[0], seed)
        for item in catalog.values():
            at = start + 4 + item["kind"] * RECORD_SIZE
            art = item["art"]
            self.assertEqual(slots[at + 68:at + RECORD_SIZE].partition(b"\0")[0],
                             fr"\Art\Sprites\Toyz\{art}\{art}.clz".encode("ascii"))
        word_bytes = struct.pack("<I", len(words))
        for index, sounds, strength in words:
            word_bytes += struct.pack(f"<{3 + len(sounds)}i", index, strength, len(sounds), *sounds)
        self.assertEqual(save[layout["words"]], word_bytes)

        values = read_care_fields(save)
        self.assertEqual(values.brains, (care["energy"], care["fullness"], care["fatness"], care["sickness"],
                                         care["medicine"], care["illness"], care["chickenPox"], 0, development["age"]))
        self.assertEqual(struct.unpack_from("<6i", save, 0x468),
                         (baby["playedAt"], baby["adoptedTime"], care["lastMealTime"], baby["adoptedTime"],
                          0, baby["playedAt"]))
        self.assertEqual((values.last_meal_time, values.saved_time), (care["lastMealTime"], care["savedTime"]))
        self.assertEqual(struct.unpack_from("<ii", save, pod_offset(8)), (development["minutes"], development["days"]))
        state = saved_development(body)
        self.assertIsNotNone(state)
        self.assertEqual((state.stages, state.initial_fatness), (tuple(development["stages"]), baby["initialFatness"]))
        self.assertEqual((state.sick, state.spots), (True, spots))
        self.assertEqual(state.preferences.disliked_foods, (baby["dislikedFood"],))
        self.assertEqual(state.preferences.current_food, progress["favoriteFood"])
        self.assertEqual((state.preferences.current_toy, state.preferences.toy_time),
                         (progress["favoriteToy"]["concept"], progress["favoriteToy"]["time"]))

        self.assertEqual(save[layout["history"]][len(b"pfmagic1\0")], int(form.endswith(("G", "GX"))))
        matrix = save[layout["associations"]]
        self.assertEqual(struct.unpack_from("<I", matrix)[0], 2 + len(progress["familiar"]))
        for index, kind in enumerate(progress["familiar"], start=2):
            self.assertEqual(struct.unpack_from("<ii16sh", matrix, 4 + index * 26), (1, index, bytes(16), kind))
        record = save[layout["careAndPreferences"]]
        self.assertEqual(struct.unpack_from("<iBi", record), (clock["countdown"], 1, clock["time"]))
        # SetChickenPoxLevel numbers the negative paint sizes after grouping rows by base ball.
        paint = sorted(map(numbers, source["paint ballz"]), key=lambda row: row[0])
        marks = [(index, int(row[1])) for index, row in enumerate(paint) if row[1] < 0]
        signed = [-size if visible == "1" else size for (_, size), visible in zip(marks, spots, strict=True)]
        self.assertEqual(struct.unpack_from("<37i", record, 9),
                         (17, *signed, 17, *(i for i, _ in marks), development["visits"]))
        self.assertEqual([record[at:at + 128].partition(b"\0")[0].decode("ascii")
                          for at in (len(record) - 256, len(record) - 128)], [clothes["diaper"], clothes["socks"]])
        copy = b64decode(updated, validate=True)
        self.assertEqual(copy[0x320:0x435], save[0x320:0x435])
        fed = read_care_fields(copy)
        self.assertEqual((fed.brains[1], fed.brains[2]), (care["fullness"] + 4, care["fatness"] + 1))
        self.assertEqual((fed.last_meal_time, fed.saved_time), (care["savedTime"] + 120,) * 2)
        for field in (0x38, 0x4c):
            self.assertEqual(struct.unpack_from("<i", copy, pod_offset(field))[0], fed.saved_time)
        after = save_layout(copy)
        self.assertEqual(copy[after["words"]], word_bytes if words else struct.pack("<6i", 1, 7, 40, 2, 3, 5))
        # A greeting and a hit each carry a count and a 24-byte record, before both garment names.
        played = copy[after["careAndPreferences"]]
        self.assertEqual(len(played), len(record) + 48)
        first, peer, when, value, second, hit, *rest = struct.unpack_from("<I16siiI16sii", played, len(played) - 312)
        self.assertEqual((first, second, when, value, rest), (1, 1, fed.saved_time, 72, [0, 0]))
        self.assertNotEqual(peer, bytes(16))
        self.assertEqual(peer, hit)
        self.assertEqual(played[-256:], record[-256:])
        learned = copy[after["associations"]]
        count = 3 + len(progress["familiar"])
        self.assertEqual(struct.unpack_from("<I", learned)[0], count)
        self.assertEqual(struct.unpack_from("<ii16sh", learned, 4 + (count - 1) * 26), (1, count - 1, bytes(16), 142))
        scores_at = 4 + count * 26 + 8 + count * 4 + 2
        self.assertEqual(struct.unpack_from("<6i", learned, scores_at), (5, 0, 0, -42 if words else 0, 0, 0))
        if model is None:
            self.assertEqual(copy[after["portraits"]], save[layout["portraits"]])
        else:
            _, (retake,) = saved_body_and_portraits(copy)
            width, height, pixels, _ = indexed_bitmap(retake)
            self.assertEqual((width, height, pixels[0]), (200, 150, 177))
            self.assertNotEqual(pixels[75 * width + 100], 177)
            self.assertGreater(pixels.count(244), 0)
        return save, copy


class AdoptionTransferTests(TransferChecks, unittest.TestCase):
    def test_generated_adoption_keeps_care_and_complete_vocabulary(self):
        # Interleave a positive paint and reverse the first two groups so both order and indices matter.
        form = APPEARANCES[0]
        data = CU + b"[Texture List]\ntile.bmp 0\n[Paint Ballz]\n1 5 0 0 1 30 -1 0 -1 0 -1\n"
        data += b"".join(f"{2 - i % 3} {-i - 2} 0 1 0 226 -1 0 -1 0 -1 0\n".encode("ascii") for i in range(17))
        module = AppearanceModule(form, data)
        module.resources["LNZ", "BABYMASTER"] = MASTER + HEAD + b"[Num Ballz]\n13\n[Species]\n3\n[Lnz Version]\n2\n"
        for name in APPEARANCES[1:]:
            module.resources["LNZ", name] = data
        self.check_transfer(module, form, [[7, [3, 5], 90], [9, [3], 20]])
