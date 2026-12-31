import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  BABYZ_3D_TOY_CLIP_NAMES,
  BABYZ_CLIP_NAMES,
  ODDBALLZ_3D_TOY_CLIP_NAMES,
  ODDBALLZ_CLIP_NAMES,
  ODDBALLZ_CREATURE_CLIP_OVERRIDES,
  PETZ_3D_TOY_CLIP_NAMES,
  PETZ_CAT_CLIP_NAMES,
  PETZ_DOG_CLIP_NAMES,
  animationClipLabel,
} from "../../web/petz/image/clip-names.js";
import { CURATED_CLIPS } from "../../web/petz/image/presets.js";

const PLACEHOLDER_RE = /^(?:clip|animation|action)\s+\d+$/i;

function assertCompleteNameTable(names, expectedLength, label) {
  assert.equal(names.length, expectedLength, `${label} should cover all ${expectedLength} clips`);
  assert.equal(Object.isFrozen(names), true, `${label} should be frozen`);
  const seen = new Set();
  for (let i = 0; i < names.length; i++) {
    const entry = names[i];
    assert.equal(typeof entry, "string", `${label}[${i}] must be a string`);
    assert.equal(entry, entry.trim(), `${label}[${i}] must not have leading or trailing whitespace`);
    assert.ok(entry.length >= 2 && entry.length <= 48, `${label}[${i}] ("${entry}") length out of bounds`);
    assert.equal(PLACEHOLDER_RE.test(entry), false, `${label}[${i}] ("${entry}") must not be a numeric placeholder`);
    assert.equal(seen.has(entry), false, `${label}[${i}] ("${entry}") duplicates an earlier clip name`);
    seen.add(entry);
  }
}

test("all primary character skeletons across Petz, Oddballz, and Babyz have complete unique clip names", () => {
  assertCompleteNameTable(PETZ_CAT_CLIP_NAMES, 493, "PETZ_CAT_CLIP_NAMES");
  assertCompleteNameTable(PETZ_DOG_CLIP_NAMES, 445, "PETZ_DOG_CLIP_NAMES");
  assertCompleteNameTable(ODDBALLZ_CLIP_NAMES, 340, "ODDBALLZ_CLIP_NAMES");
  assertCompleteNameTable(BABYZ_CLIP_NAMES, 422, "BABYZ_CLIP_NAMES");
});

test("all bundled 3D toy skeletons across all three games have complete clip names", () => {
  assertCompleteNameTable(PETZ_3D_TOY_CLIP_NAMES.BN, 22, "PETZ_3D_TOY_CLIP_NAMES.BN");
  assertCompleteNameTable(PETZ_3D_TOY_CLIP_NAMES.MOUSE, 14, "PETZ_3D_TOY_CLIP_NAMES.MOUSE");
  for (const mound of ["DIRT", "GRASS", "SAND"]) {
    assertCompleteNameTable(PETZ_3D_TOY_CLIP_NAMES[mound], 2, `PETZ_3D_TOY_CLIP_NAMES.${mound}`);
  }
  for (const single of ["BONE", "BONE_F1", "STIC", "STIC_D1", "TUGS", "MILK", "BALL_A1", "CLOTHES", "_DOG_MBOX_H1"]) {
    assertCompleteNameTable(PETZ_3D_TOY_CLIP_NAMES[single], 1, `PETZ_3D_TOY_CLIP_NAMES.${single}`);
  }

  assertCompleteNameTable(ODDBALLZ_3D_TOY_CLIP_NAMES.GRUB, 5, "ODDBALLZ_3D_TOY_CLIP_NAMES.GRUB");
  assertCompleteNameTable(ODDBALLZ_3D_TOY_CLIP_NAMES.LOLP, 1, "ODDBALLZ_3D_TOY_CLIP_NAMES.LOLP");
  assertCompleteNameTable(ODDBALLZ_3D_TOY_CLIP_NAMES.LOLLIPOP, 1, "ODDBALLZ_3D_TOY_CLIP_NAMES.LOLLIPOP");
  assertCompleteNameTable(ODDBALLZ_3D_TOY_CLIP_NAMES.SNOW, 1, "ODDBALLZ_3D_TOY_CLIP_NAMES.SNOW");

  assertCompleteNameTable(BABYZ_3D_TOY_CLIP_NAMES.BUNNY, 23, "BABYZ_3D_TOY_CLIP_NAMES.BUNNY");
  assertCompleteNameTable(BABYZ_3D_TOY_CLIP_NAMES.DOLL, 21, "BABYZ_3D_TOY_CLIP_NAMES.DOLL");
  for (const single of ["CLOTHES", "DROPPER", "FOODBLOB", "MILK", "RATTLE", "SPOON"]) {
    assertCompleteNameTable(BABYZ_3D_TOY_CLIP_NAMES[single], 1, `BABYZ_3D_TOY_CLIP_NAMES.${single}`);
  }
});

test("animationClipLabel resolves Petz, Oddballz, Babyz, creature overrides, and 3D toys cleanly", () => {
  // Petz Cat & Dog key animations align with curated presets and paired interactions
  assert.equal(animationClipLabel("petz", "cat", 0), "Standing idle");
  assert.equal(animationClipLabel("petz", "CAT", 91), "Stretch");
  assert.equal(animationClipLabel("petz", "cat", 143), "Cat fight (initiator)");
  assert.equal(animationClipLabel("petz", "cat", 250), "Cat fight (responder)");
  assert.equal(animationClipLabel("petz", "cat", 384), "Walk");
  assert.equal(animationClipLabel("petz", "dog", 21), "Shake toy");
  assert.equal(animationClipLabel("petz", "DOG", 390), "Walk");
  assert.equal(animationClipLabel("petz", "dog", 427), "Tail wag");

  for (const species of ["cat", "dog"]) {
    for (const preset of CURATED_CLIPS[species]) {
      assert.ok(
        animationClipLabel("petz", species, preset.clip).length > 0,
        `Petz ${species} preset ${preset.id} (clip ${preset.clip}) must have a clip name`,
      );
    }
  }

  // Petz 3D toys
  assert.equal(animationClipLabel("petz", "mouse", 7), "Scurry run");
  assert.equal(animationClipLabel("petz", "BN", 2), "Standing idle");
  assert.equal(animationClipLabel("petz", "bunny", 1), "Nose twitch");
  assert.equal(animationClipLabel("petz", "DIRT", 0), "Dig mound");
  assert.equal(animationClipLabel("petz", "DIRT", 1), "Fill mound");
  assert.equal(animationClipLabel("petz", "_DOG_MBOX_H1", 0), "Music box dance");

  // Oddballz creatures + Jester override + 3D toys
  assert.equal(animationClipLabel("oddballz", "ODD", 2), "Hatch from egg");
  assert.equal(animationClipLabel("oddballz", "creature", 10), "Vocalize and sneeze");
  assert.equal(animationClipLabel("oddballz", "ODD", 10, { creatureCode: "JE" }), "Wink and vocalize");
  assert.equal(ODDBALLZ_CREATURE_CLIP_OVERRIDES.JE[10], "Wink and vocalize");
  assert.equal(animationClipLabel("oddballz", "ODD", 252, { creatureCode: "HK" }), "Play music and sing");
  assert.equal(animationClipLabel("oddballz", "ODD", 331), "Pop Box dance");
  assert.equal(animationClipLabel("oddballz", "ODD", 339, { creatureCode: "JE" }), "Juggle and acrobatics");
  assert.equal(animationClipLabel("oddballz", "GRUB", 0), "Wiggle and hop");
  assert.equal(animationClipLabel("oddballz", "lollipop", 0), "Swirl idle");
  assert.equal(animationClipLabel("oddballz", "snow", 0), "Melt");

  // Babyz babies + 3D toys
  assert.equal(animationClipLabel("babyz", "BABY", 39), "Crawl");
  assert.equal(animationClipLabel("babyz", "baby", 62), "Portrait idle");
  assert.equal(animationClipLabel("babyz", "BABY", 325), "Sit & breathe");
  assert.equal(animationClipLabel("babyz", "BABY", 364), "Wave");
  assert.equal(animationClipLabel("babyz", "BABY", 389), "Walk");
  assert.equal(animationClipLabel("babyz", "BABY", 400), "Sleep");
  assert.equal(animationClipLabel("babyz", "BABY", 411), "Laugh & giggle");
  assert.equal(animationClipLabel("babyz", "BUNNY", 1), "Standing idle");
  assert.equal(animationClipLabel("babyz", "DOLL", 4), "Dropped on back");
  assert.equal(animationClipLabel("babyz", "DOLL", 12), "Sitting idle");
  assert.equal(animationClipLabel("babyz", "DROPPER", 0), "Squeeze dropper");

  // Bounds and unknown inputs return empty strings without throwing
  assert.equal(animationClipLabel("petz", "cat", -1), "");
  assert.equal(animationClipLabel("petz", "cat", 999), "");
  assert.equal(animationClipLabel("petz", "cat", 1.5), "");
  assert.equal(animationClipLabel("unknown", "cat", 0), "");
  assert.equal(animationClipLabel("petz", "UNKNOWN_TOY", 0), "");
});

test("Image Maker page controller displays and searches animation clip labels", () => {
  const appPath = fileURLToPath(new URL("../../web/petz/image/app.js", import.meta.url));
  const appSource = readFileSync(appPath, "utf8");
  assert.match(appSource, /function formatClipOptionLabel\(row\)[\s\S]*row\.label[\s\S]*Clip \$\{row\.clip\} · \$\{row\.label\}/);
  assert.match(appSource, /searchable = row\.label \? `\$\{row\.clip\} \$\{row\.label\}`\.toLowerCase\(\)/);
});
