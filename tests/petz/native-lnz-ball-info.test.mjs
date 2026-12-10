import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createNativeLnzBallInfo } from "../../web/petz/native-lnz-ball-info.js";
import { createNativeLnzLoading } from "../../web/petz/native-lnz-loading.js";
import { createNativeLnzAddedBalls } from "../../web/petz/native-lnz-added-balls.js";

const ansi = value => Uint8Array.from([...value].map(c => c.charCodeAt(0)).concat(0));
const fields = ["fieldd7d4", "fielddfd4", "fielde7d4", "fieldefd4", "field1ca70", "field1d270", "fieldf7d4"];
function fixture(lines = [], base = 4, added = 0) {
  const section = { lines: lines.map(ansi), index: 0 }, events = [];
  const lnz = {
    field8: base, fieldc: added, field10: 0, fieldffd4: 99, fieldffd8: new Int32Array(15),
    field15110: new Int32Array(14 * Math.max(added, 1)).fill(-77),
    field8cc: { field0: [null, {}, {}], field4: 3, field8: 3 },
    field8dc: Array.from({ length: 512 }, () => ({ field0: -1, field4: 1, field8: { field0: null, field4: 0, field8: 0 } })),
  };
  fields.forEach((field, i) => { lnz[field] = new Int32Array(512).fill(90 + i); });
  const world = { getNativeLnzParserLocale() { assert.equal(this, world); return "C"; } };
  const helpers = {
    nextLine(value) { assert.equal(this, world); assert.equal(value, section); events.push("line"); return section.lines[section.index++] ?? null; },
    availableGroups(value) { events.push("groups"); createNativeLnzLoading(world).availableGroups(value); },
    fixTextures(value) { events.push("textures"); createNativeLnzAddedBalls(world).fixTextures(value); },
  };
  return { lnz, world, section, helpers, events, api: createNativeLnzBallInfo(world, helpers) };
}
test("Ballz Info resets exactly its four defaults, copies fill before parsing and maps both colors", () => {
  const f = fixture(["0,255,19,3,4,5,6,1", "8 9 20 -3 -4 -5 -1 2"]);
  f.api.loadBallInfo(f.lnz, f.section);
  assert.deepEqual(fields.map(field => f.lnz[field][0]), [244, 248, 245, 4, 3, 5, 6]);
  assert.deepEqual(fields.map(field => f.lnz[field][1]), [248, 248, 7, -4, -3, -5, -1]);
  assert.deepEqual(fields.map(field => f.lnz[field][511]), [248, 248, 244, 2, 94, 95, -1]);
  assert.deepEqual(f.lnz.field8dc.slice(0, 2).map(row => row.field0), [1, 2]);
  assert.deepEqual(f.events, ["groups", "line", "line", "line", "textures"]);
  // The native availability pass precedes rows, so newly read group6 does not
  // change the published list until the outer loader's later pass.
  assert.deepEqual([...f.lnz.fieldffd8], Array.from({ length: 15 }, (_, i) => i));
});
test("empty selected Ballz Info still initializes all512 slots and performs both helpers", () => {
  const f = fixture(); delete f.world.getNativeLnzParserLocale;
  f.api.loadBallInfo(f.lnz, f.section);
  assert.deepEqual(f.events, ["groups", "line", "textures"]);
  assert.ok(f.lnz.fieldd7d4.every(value => value === 248));
  assert.ok(f.lnz.fieldf7d4.every(value => value === -1));
});
test("Ballz Info missing or failed columns retain existing targets, including ignored scratch", () => {
  const f = fixture(["9", "1,2,bad,8,9,10,11,12", "   "]);
  f.api.loadBallInfo(f.lnz, f.section);
  assert.deepEqual(fields.map(field => f.lnz[field][0]), [7, 248, 244, 2, 94, 95, -1]);
  assert.deepEqual(fields.map(field => f.lnz[field][1]), [1, 248, 2, 2, 94, 95, -1]);
  assert.equal(f.lnz.fieldd7d4[2], 248);
});
test("integer scanner preserves octal/hex autodetection and saturated int overflow without long failbit", () => {
  const f = fixture(["010,0xff,2147483648,0x10,3,2147483648,-1,-1"]);
  f.api.loadBallInfo(f.lnz, f.section);
  assert.deepEqual(fields.map(field => f.lnz[field][0]), [248, 248, 245, 3, 16, 2147483647, -1]);
});
test("initialization writes per slot in native order and retains prefix on a short backing failure", () => {
  const f = fixture(); f.lnz.fielde7d4 = new Int32Array(1).fill(66);
  assert.throws(() => f.api.loadBallInfo(f.lnz, f.section), /fielde7d4/);
  assert.deepEqual([...f.lnz.fieldd7d4.slice(0, 3)], [248, 248, 90]);
  assert.equal(f.lnz.fielde7d4[0], 244);
  assert.deepEqual([...f.lnz.fieldefd4.slice(0, 2)], [2, 93]);
  assert.deepEqual(f.events, []);
});
test("Ballz Info optional texture writes use the actual record and cleanup rejects missing slots", () => {
  const f = fixture(["1,2,0,3,4,5,6,0"]);
  f.api.loadBallInfo(f.lnz, f.section);
  assert.equal(f.lnz.field8dc[0].field0, -1);
  const g = fixture(["1,2,0,3,4,5,6,9"]);
  // A texture number past the texture vector's slots is a missing texture (port choice, native-lnz-added-balls.js).
  g.api.loadBallInfo(g.lnz, g.section);
  assert.equal(g.lnz.field8dc[0].field0, -1);
  assert.equal(g.lnz.fieldd7d4[0], 1);
});
test("Color Override routes base and added targets with exact member offsets and fill conversion only", () => {
  const f = fixture(["1,0,3,1", "4,255,5,2", "5,8,-1,-1"], 4, 2);
  f.api.loadColorOverride(f.lnz, f.section);
  assert.equal(f.lnz.fieldd7d4[1], 244); assert.equal(f.lnz.fieldf7d4[1], 3);
  assert.equal(f.lnz.field8dc[1].field0, 1);
  assert.deepEqual([4, 7, 12].map(index => f.lnz.field15110[index]), [245, 5, 2]);
  assert.deepEqual([18, 21, 26].map(index => f.lnz.field15110[index]), [248, -1, -1]);
  assert.equal(f.lnz.fielde7d4[1], 92); assert.equal(f.lnz.fielddfd4[1], 91);
  assert.deepEqual(f.events, ["line", "line", "line", "line", "textures"]);
});
test("optional fields reset to INT_MIN per row; values below-1 do not write", () => {
  const f = fixture(["0,1,4,1", "1,2", "2,3,-2,-2147483648", "3,4,-1,-1"]);
  f.api.loadColorOverride(f.lnz, f.section);
  assert.deepEqual([...f.lnz.fieldf7d4.slice(0, 4)], [4, 96, 96, -1]);
  assert.deepEqual(f.lnz.field8dc.slice(0, 4).map(row => row.field0), [1, -1, -1, -1]);
});
test("malformed optional group stores scanner zero but does not invent a texture", () => {
  const f = fixture(["0,9,invalid,2"]);
  f.api.loadColorOverride(f.lnz, f.section);
  assert.equal(f.lnz.fieldd7d4[0], 7);
  assert.equal(f.lnz.fieldf7d4[0], 0);
  assert.equal(f.lnz.field8dc[0].field0, -1);
});
test("Color Override retains scratch after failed initial prefix and added routing rewrites index", () => {
  const f = fixture(["5,9,2,1", "  "], 4, 2);
  f.api.loadColorOverride(f.lnz, f.section);
  assert.equal(f.lnz.field15110[18], 7);
  assert.equal(f.lnz.fieldd7d4[1], 7);
  assert.equal(f.lnz.fieldf7d4[1], 96);
});
test("unread first color scratch is an explicit boundary before destination writes", () => {
  for (const row of ["  ", "2", "bad"] ) {
    const f = fixture([row]);
    assert.throws(() => f.api.loadColorOverride(f.lnz, f.section), /initialized native color/);
    assert.equal(f.lnz.fieldd7d4[0], 90);
    assert.equal(f.events.includes("textures"), false);
  }
});
test("negative index is not clamped and failure retains stream advancement", () => {
  const f = fixture(["-1,9,2,1"]);
  assert.throws(() => f.api.loadColorOverride(f.lnz, f.section), /fieldd7d4/);
  assert.equal(f.section.index, 1);
  assert.equal(f.lnz.fieldf7d4[0], 96);
});
test("added count does not restrict Color Override and native offset arithmetic wraps", () => {
  const f = fixture(["4,1,-1,-1"], 4, 0);
  f.api.loadColorOverride(f.lnz, f.section);
  assert.equal(f.lnz.field15110[4], 1);
  const g = fixture(["1073741824,9"], 2147483647, 0);
  g.helpers.fixTextures = () => {};
  createNativeLnzBallInfo(g.world, g.helpers).loadColorOverride(g.lnz, g.section);
  assert.equal(g.lnz.fieldd7d4[0], 7);
});
test("missing parser locale and asynchronous nextLine fail at their reached boundaries", () => {
  const f = fixture(["0,9"]); delete f.world.getNativeLnzParserLocale;
  assert.throws(() => f.api.loadColorOverride(f.lnz, f.section), /getNativeLnzParserLocale/);
  const g = fixture(); g.helpers.nextLine = () => Promise.resolve(null);
  assert.throws(() => createNativeLnzBallInfo(g.world, g.helpers).loadBallInfo(g.lnz, g.section), /synchronous nextLine/);
  assert.ok(g.lnz.fieldd7d4.every(value => value === 248));
});
test("Ballz Info forward alternate copy preserves overlapping scalar backing", () => {
  const f = fixture(), backing = new Int32Array(513);
  f.lnz.fieldd7d4 = backing.subarray(0, 512);
  f.lnz.fielddfd4 = backing.subarray(1, 513);
  // After native defaults, available source values are all248, so introduce
  // the distinct source at the source-copy boundary without snapshotting it.
  const outlines = f.lnz.fielde7d4;
  let reads = 0;
  Object.defineProperty(f.lnz, "fieldd7d4", { get() { if (++reads === 513) backing[0] = 33; return backing.subarray(0, 512); } });
  f.api.loadBallInfo(f.lnz, f.section);
  assert.ok(backing.every(value => value === 33));
  assert.ok(outlines.every(value => value === 244));
});
test("Color Override later destination failure retains its fill store and skips final fixup", () => {
  const f = fixture(["1,9,4"]); delete f.lnz.fieldf7d4;
  assert.throws(() => f.api.loadColorOverride(f.lnz, f.section), /fieldf7d4/);
  assert.equal(f.lnz.fieldd7d4[1], 7);
  assert.equal(f.events.includes("textures"), false);
});
test("installed cat and dog Ballz Info plus Color Override rows retain their native columns", context => {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const python = process.env.PETZ_TEST_PYTHON ?? path.join(root, ".venv", "Scripts", "python.exe");
  if (!existsSync(path.join(root, "resources", "petz", "index.json")) || !existsSync(python)) {
    context.skip("Imported resources or project Python interpreter unavailable"); return;
  }
  const result = spawnSync(python, ["-c", [
    "import json", "from server.petz.import_assets import load_project_assets", "s=load_project_assets(); result=[]; seen=set()",
    "for identity,(species,path) in s.breeds.items():",
    " if species in seen: continue", " seen.add(species)",
    " resource,sections=s.breed_definition(identity,variation_seed=0)",
    " result.append(dict(species=species,resource=resource.name,rows=sections['ballz info'],overrides=sections.get('color info override',[])))",
    "print(json.dumps(result))",
  ].join("\n")], { cwd: root, encoding: "utf8", maxBuffer: 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const packets = JSON.parse(result.stdout);
  assert.equal(packets.length, 2);
  let overrideRows = 0;
  const converted = value => ({ 0: 244, 255: 245, 8: 248, 9: 7 })[value] ?? value;
  for (const packet of packets) {
    const f = fixture(packet.rows, packet.rows.length);
    f.lnz.field15110 = new Int32Array(14 * 512).fill(-77);
    f.lnz.field8cc.field0 = Array.from({ length: 256 }, () => ({}));
    f.api.loadBallInfo(f.lnz, f.section);
    packet.rows.forEach((row, i) => {
      const values = row.trim().split(/[,\s]+/).slice(0, 8).map(Number);
      assert.ok(values.length === 8 && values.every(Number.isInteger), `${packet.species}/${packet.resource} row${i}`);
      assert.deepEqual(fields.map(field => f.lnz[field][i]),
        [converted(values[0]), 248, converted(values[1]), values[4], values[3], values[5], values[6]]);
      assert.equal(f.lnz.field8dc[i].field0, values[7]);
    });
    f.section.lines = packet.overrides.map(ansi); f.section.index = 0;
    f.api.loadColorOverride(f.lnz, f.section);
    overrideRows += packet.overrides.length;
    const expected = new Map();
    for (const row of packet.overrides) {
      const [index, value] = row.trim().split(/[,\s]+/).map(Number);
      expected.set(index, converted(value));
    }
    for (const [index, value] of expected) {
      assert.equal(index < packet.rows.length ? f.lnz.fieldd7d4[index] : f.lnz.field15110[(index - packet.rows.length) * 14 + 4], value);
    }
  }
  assert.ok(overrideRows > 0);
});
