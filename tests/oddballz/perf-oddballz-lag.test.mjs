// Differential parity and edge-case checks for Oddballz multi-unit lookups, notice scans,
// scratch-free ball/line/frame rasterization (including recursive attachments), scalar hit testing
// and cached DataView / Uint32Array presentation views.
import assert from 'node:assert/strict';
import test from 'node:test';
import {oddballzCreatureBallPoint, oddballzCreatureHitBall} from '../../web/oddballz/creature.js';
import {copyOddballzDrawState, createOddballzDrawState, drawOddballzBallzFrame, orderOddballzBalls, shadeOddballzColour}
  from '../../web/oddballz/draw.js';
import {createOddballzEgg} from '../../web/oddballz/egg.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {noticeOddballzCreatures, ODDBALLZ_NOTICE} from '../../web/oddballz/notice.js';
import {createOddballzSurface, drawOddballzFrame, updateOddballzShownPicture} from '../../web/oddballz/playpen.js';
import {createOddballzRandom, createOddballzSpanTables, drawOddballzBall, drawOddballzLine, ODDBALLZ_FUZZ_SEED, ODDBALLZ_RAMPS}
  from '../../web/oddballz/raster.js';
import {oddballzTextureFor} from '../../web/oddballz/texture.js';
import {createOddballzCreatureView, createOddballzShellView, exchangeOddballzLooseEyes, oddballzCreatureFor,
        oddballzUnitOf, oddballzUnitWithCat, oddballzUnitWithEgg, rememberOddballzUnit, rememberOddballzUnitList}
  from '../../web/oddballz/units.js';
import {createOddballzWorld, drawOddballzWorld, updateOddballzWorld} from '../../web/oddballz/world.js';

const s16 = value => (value << 16) >> 16;

function syntheticWorld(creatures = 16) {
  const base = {left: 0, top: 0, right: 400, bottom: 100, width: 400, height: 100, stride: 400,
                pixels: new Uint8Array(400 * 100).fill(2)};
  const small = {left: 0, top: 0, right: 8, bottom: 8, width: 8, height: 8, stride: 8, pixels: new Uint8Array(64).fill(5)};
  const eggs = Array.from({length: 12}, (_, i) => ({
    code: `E${i}`,
    tray: 1,
    slot: i + 1,
    filmstrip: {named: () => small, frames: [small]},
  }));
  const random = createOddballzRandom(7);
  return createOddballzWorld(
    {
      shelf: {named: name => (name === 'ShlfA' ? base : small), frames: [base, small]},
      funnel: {named: () => small},
      tile: {width: 4, height: 4, stride: 4, pixels: new Uint8Array(16).fill(1)},
      colours: {index: c => c & 255, lookup: new Uint8Array(256)},
      eggs,
      creatures: new Map(),
    },
    {width: 640, height: 480},
    random,
    {creatures},
  );
}

test('O(1) unit ownership maps handle splitFirstUnit, sparse active subsets, loose eye swaps, cross-world isolation and mocks', () => {
  const w = syntheticWorld(24);
  const otherWorld = syntheticWorld(4);
  otherWorld.splitFirstUnit();

  // Before splitting, unit 0 is the world itself and no enumerable properties were added.
  assert.equal(oddballzUnitWithCat(w.allUnits, w.cat), w);
  assert.equal(oddballzUnitWithEgg(w.allUnits, w.egg), w);
  assert.equal(oddballzUnitWithCat(w.units, w.cat), w);
  assert.equal(oddballzUnitWithCat(w.allUnits, w.shelf), undefined);
  assert.equal(oddballzUnitWithEgg(w.allUnits, w.shelf), undefined);

  // After splitting, unit 0 resolves to the non-extensible view.
  const firstView = w.splitFirstUnit();
  assert.equal(Object.isExtensible(firstView), false);
  assert.equal(oddballzUnitWithCat(w.allUnits, w.cat), firstView);
  assert.equal(oddballzUnitWithEgg(w.allUnits, w.egg), firstView);

  // Cross-world isolation: another playpen's unit 0 cat/egg must never match this playpen's unit lists.
  assert.equal(oddballzUnitWithCat(w.allUnits, otherWorld.cat), undefined);
  assert.equal(oddballzUnitWithEgg(w.allUnits, otherWorld.egg), undefined);

  // Populate 20 units with eyes and verify sparse active subsets (when intermediate eggs return home).
  const makeEye = (cat, side, state = 1) => ({
    type: 12 + side,
    eyeCat: cat,
    sm: {state},
    holder: null,
    field5f: 0,
    middle: {x: 0, y: 0},
  });
  w.cat.middle = {x: 50, y: 50};
  w.cat.eyes = [makeEye(w.cat, 0), makeEye(w.cat, 1)];
  for (let index = 1; index < 20; index++) {
    const unit = createOddballzCreatureView(w, index, view => {
      view.cat = {type: 8, shown: 1, sm: {state: 0}, rect: {left: 0, top: 0, right: 10, bottom: 10}, z: 0,
                  middle: {x: 50 + index * 20, y: 60}, events: new Int16Array(10).fill(-1)};
      view.cat.eyes = [makeEye(view.cat, 0), makeEye(view.cat, 1)];
      view.egg = createOddballzEgg(w.shelf);
      view.shell = createOddballzShellView(w.shell);
      view.event = () => {};
    });
    w.allUnits.push(unit);
    w.list.unshift(unit.egg, unit.cat);
    rememberOddballzUnit(unit);
  }

  // Run a full multi-unit world update and stage draw across all 20 units and verify O(1) dispatch.
  updateOddballzWorld(w, createOddballzPointer());
  assert.equal(w.updates, 1);
  const drawn = drawOddballzWorld(w);
  assert.equal(drawn.surface.width, 640);
  assert.equal(drawn.surface.height, 480);

  // Filter out intermediate units so w.units is a non-contiguous sorted subsequence [0, 3, 4, 9, 15, 19].
  const activeIndices = new Set([0, 3, 4, 9, 15, 19]);
  w.units = rememberOddballzUnitList(w.allUnits.filter((_, i) => activeIndices.has(i)));
  for (let i = 0; i < 20; i++) {
    const unit = w.allUnits[i];
    assert.equal(oddballzUnitWithCat(w.allUnits, unit.cat), unit);
    assert.equal(oddballzUnitWithEgg(w.allUnits, unit.egg), unit);
    assert.equal(oddballzUnitWithCat(w.units, unit.cat), activeIndices.has(i) ? unit : undefined);
    assert.equal(oddballzUnitWithEgg(w.units, unit.egg), activeIndices.has(i) ? unit : undefined);
    // oddballzCreatureFor resolves an eye's owner even when that creature's unit is not in w.units.
    assert.equal(oddballzCreatureFor(w, unit.cat.eyes[0]), unit);
    if (activeIndices.has(i)) assert.equal(oddballzUnitOf(w, unit.cat), unit);
  }

  // Exchange loose eyes between unit 2 and unit 14 and confirm eyeCat lookup immediately reflects new owners.
  const u2 = w.allUnits[2], u14 = w.allUnits[14];
  const eye2 = u2.cat.eyes[0], eye14 = u14.cat.eyes[0];
  eye2.sm.state = 2;
  eye14.sm.state = 2;
  eye2.middle = {...u14.cat.middle};
  eye14.middle = {...u2.cat.middle};
  exchangeOddballzLooseEyes(w);
  assert.equal(u2.cat.eyes[0], eye14);
  assert.equal(u14.cat.eyes[0], eye2);
  assert.equal(oddballzCreatureFor(w, eye14), u2);
  assert.equal(oddballzCreatureFor(w, eye2), u14);

  // resolveSprite caches absent-type misses as null and invalidates when list length changes.
  let scans = 0;
  const probe = {get type() { scans++; return 99; }, shown: 0, rect: {left: 0, top: 0, right: 0, bottom: 0}, z: 0};
  w.secondarySprites.push(probe);
  scans = 0;
  const fallbackEye = w.cat.eyes[0];
  assert.equal(w.resolveSprite(31), fallbackEye);
  assert.equal(scans, 1);
  assert.equal(w.resolveSprite(31), fallbackEye);
  assert.equal(scans, 1, 'cached miss must not rescan secondarySprites');
  const addedType31 = {type: 31, shown: 0, rect: {left: 0, top: 0, right: 0, bottom: 0}, z: 0};
  w.list.push(addedType31);
  assert.equal(w.resolveSprite(31), addedType31, 'list change must clear the sprite cache');

  // Unregistered synthetic plain-object unit arrays still fall back to linear scan, including dynamic mutation.
  const eggA = {type: 14}, eggB = {type: 14}, catA = {type: 8};
  const customUnits = [{egg: eggA, cat: {}}, {egg: {}, cat: catA}];
  assert.equal(oddballzUnitWithEgg(customUnits, eggA), customUnits[0]);
  assert.equal(oddballzUnitWithCat(customUnits, catA), customUnits[1]);
  customUnits[1].egg = eggB;
  assert.equal(oddballzUnitWithEgg(customUnits, eggB), customUnits[1]);
});

test('noticeOddballzCreatures single-pass distance check matches the two-pass reference across boundary ranges and ties', () => {
  function referenceNotice(world, units) {
    const stream = world.noticed, N = ODDBALLZ_NOTICE;
    const draw = () => {
      stream.state = (Math.imul(stream.state, 1103515245) + 12345) >>> 0;
      return (stream.state >>> 16) & 0x7fff;
    };
    const nearest = (cat, range) => {
      let other = null, least = range * range;
      for (const {cat: near} of units) {
        if (near === cat || !near.shown || near.inEgg) continue;
        const dx = near.middle.x - cat.middle.x, dy = near.middle.y - cat.middle.y, distance = dx * dx + dy * dy;
        if (distance <= least) { least = distance; other = near; }
      }
      return other;
    };
    const free = cat => cat.active && cat.held !== 1 && cat.shown && !cat.inEgg && !!cat.being?.sprite?.fudgers;
    for (const unit of units) {
      const {cat} = unit;
      if (cat.inEgg || !cat.shown) continue;
      if (cat.noticeWait === undefined) {
        cat.noticeWait = N.wait + draw() % N.spread;
        cat.walkWait = N.walkWait + draw() % N.walkSpread;
        cat.walkKind = draw() % 100 < N.approach ? 1 : 2;
      }
      const lookDue = cat.noticeWait-- <= 0, walkDue = cat.walkWait-- <= 0;
      if (!lookDue && !walkDue) continue;
      const other = free(cat) ? nearest(cat, N.range) : null;
      if (!other) { stream.far++; continue; }
      const state = cat.gs.state;
      if (walkDue && N.walk.includes(state) && !N.climbing.includes(cat.sm.state) && !cat.attachedType) {
        const near = nearest(cat, N.walkRange);
        if (near) { stream.walked = (stream.walked ?? 0) + 1; cat.walkWait = 100; cat.noticeWait = 100; continue; }
      }
      if (lookDue && N.calm.includes(state)) {
        stream.looks++;
        cat.noticed = other;
        cat.noticeWait = N.wait + draw() % N.spread;
      } else stream.busy++;
    }
  }

  // Test distances just inside and outside walkRange (700) and range (900), plus equidistant peers and non-calm states.
  const makeFixture = () => {
    const world = {stage: {width: 1280, height: 960}, random: {state: 99}};
    Object.defineProperty(world, 'noticed', {
      value: {state: 12345, looks: 0, approaches: 0, retreats: 0, far: 0, busy: 0},
    });
    const specs = [
      {x: 0, y: 0, gs: 5, sm: 1, lookWait: 0, walkWait: 50},
      {x: 701, y: 0, gs: 5, sm: 1, lookWait: 0, walkWait: 0},   // > walkRange (700), <= range (900)
      {x: 1602, y: 0, gs: 8, sm: 30, lookWait: 0, walkWait: 0}, // at 901 from peer 1 -> far unless another peer is closer
      {x: 2600, y: 0, gs: 5, sm: 1, lookWait: 0, walkWait: 0},  // > 900 from everyone -> far
      {x: 0, y: 500, gs: 14, sm: 1, lookWait: 0, walkWait: 0},  // gs 14 is in calm, not in walk
      {x: 0, y: -500, gs: 5, sm: 17, lookWait: 0, walkWait: 0}, // sm 17 is climbing
    ];
    const units = specs.map((spec, i) => ({
      unit: i,
      stage: world.stage,
      random: createOddballzRandom(5),
      cat: {
        active: 1,
        held: 0,
        shown: 1,
        inEgg: 0,
        attachedType: 0,
        middle: {x: spec.x, y: spec.y},
        gs: {state: spec.gs},
        sm: {state: spec.sm},
        noticeWait: spec.lookWait,
        walkWait: spec.walkWait,
        walkKind: 1,
        being: {
          body: {state: new Int16Array(0x5cc)},
          sprite: {
            acutenessDefault: 10,
            fudgers: Array.from({length: 40}, () => ({setRate() {}, setTarget() {}, reset() {}})),
          },
        },
      },
    }));
    return {world, units};
  };

  const actual = makeFixture(), expected = makeFixture();
  noticeOddballzCreatures(actual.world, actual.units);
  referenceNotice(expected.world, expected.units);
  assert.deepEqual(
    [actual.world.noticed.looks, actual.world.noticed.far, actual.world.noticed.busy,
     actual.units.map(u => u.cat.noticed && actual.units.findIndex(p => p.cat === u.cat.noticed))],
    [expected.world.noticed.looks, expected.world.noticed.far, expected.world.noticed.busy,
     expected.units.map(u => u.cat.noticed && expected.units.findIndex(p => p.cat === u.cat.noticed))],
  );
});

// Independent allocating reference for drawOddballzBallzFrame to verify scratch pen reuse and recursive attachments.
function referenceDrawBallzFrame(surface, {tables, index, textures}, frame, lightsOn = true, whiskerClock = frame.drawState) {
  const {pose, ballz, model, drawState, point, state = {}, attachedBall, drawAttachment} = frame;
  const order = orderOddballzBalls(drawState, pose, ballz, model);
  const {balls} = ballz, {keyBalls: k, eyes, irises} = model;
  const margin = state.margin ?? 0, widen = state.eyeWiden ?? 0;
  const {left: boundsLeft, top: boundsTop} = pose.bounds;
  const tongueOut = (ballz.field14ea ?? 1) !== 0 && (ballz.field14ec ?? Number(ballz.tongueOut === true)) !== 0;
  const shown = i => i < balls || ballz.shown[i - balls] > 0;
  const centre = i => [s16(point.x + pose.positions[3 * i] - boundsLeft), s16(point.y + pose.positions[3 * i + 1] - boundsTop)];
  const visible = ball => {
    if (ball >= balls && !(ballz.shown[ball - balls] > 0)) return false;
    if ((!tongueOut && (ball === k.tongue1 || ball === k.tongue2)) || ball === irises[0] || ball === irises[1]) return false;
    return lightsOn || ((ball === eyes[0] || ball === eyes[1]) && ball !== k.nose && ball !== k.nostril1 && ball !== k.nostril2);
  };
  const textureFor = (ball, colour) => {
    if (colour < ODDBALLZ_RAMPS.first || colour > ODDBALLZ_RAMPS.textureLast) return null;
    const n = model.textures[ball];
    if (n < 0) return null;
    const pixels = textures(n);
    return pixels ? oddballzTextureFor(pixels, model.textureList[n].flag === 0 ? 1 : 0, colour) : null;
  };
  const lineDone = lightsOn ? new Uint16Array(350) : null;
  const coatBall = ball => ball < balls || model.added[ball - balls].group === 0;
  const drawLine = n => {
    const L = model.linez[n];
    const {start: s, end: e} = L;
    if (!shown(s) || !shown(e) || !(tongueOut || (s !== k.tongue1 && e !== k.tongue2))) return;
    const [x1, y1] = centre(s), [x2, y2] = centre(e);
    if (x1 === x2 && y1 === y2) return;
    let r1 = s16(Math.trunc(pose.radii[s] * L.startThickness / 100));
    let r2 = s16(Math.trunc(pose.radii[e] * L.endThickness / 100));
    if (r1 <= 1 && r2 <= 1) return;
    r1 = Math.max(1, r1);
    r2 = Math.max(1, r2);
    const mean = Math.trunc(s16(drawState.shade[s] + drawState.shade[e]) / 2);
    let colour = L.colour, texture = null, {left, right} = L;
    if (colour < 0) {
      const owner = colour === -1 ? s : e;
      colour = shadeOddballzColour(model.colours[owner], mean);
      texture = textureFor(owner, colour);
    } else colour = shadeOddballzColour(colour, mean);
    if (right < 0 && !texture) right = colour;
    if (left < 0 && !texture) left = colour;
    if (ballz.textureOverride && coatBall(s) && coatBall(e)) {
      colour = 1; left = right = -1; texture = ballz.textureOverride;
    }
    drawOddballzLine(surface, {x1, y1, x2, y2, r1, r2, colour, left, right, texture, mode: model.lineMode}, index);
  };
  for (const ball of order) {
    if (!visible(ball)) continue;
    if (model.drawOmitted[ball]) {
      if (lightsOn && ball === attachedBall) drawAttachment();
      continue;
    }
    const eye = ball === eyes[0] || ball === eyes[1], nose = ball === k.nose || ball === k.nostril1 || ball === k.nostril2;
    const r = pose.radii[ball], [cx, cy] = centre(ball), links = model.lineLists, firstLink = 4 * ball;
    if (lightsOn && !model.field7881 && model.linesBefore) {
      for (let j = 0; j < 4; j++) {
        const n = links[firstLink + j];
        if (n && !lineDone[n]) { drawLine(n); lineDone[n] = 1; }
      }
    }
    const grow = widen && eye ? widen : 0;
    const block = {
      left: cx - r - grow, top: cy - r - grow, right: cx + r + grow, bottom: cy + r + grow,
      colour: model.colours[ball] & 255, edge: model.outlines[ball] & 255,
      fuzz: s16(model.fuzz[ball] + model.extraFuzz[ball] + margin), texture: null, mode: model.circleMode,
    };
    block.diameter = block.bottom - block.top;
    if (nose) block.outlineType = -3;
    else {
      block.outlineType = model.outlineTypes[ball];
      block.colour = shadeOddballzColour(block.colour, drawState.shade[ball]);
      block.texture = textureFor(ball, block.colour);
    }
    if (ballz.textureOverride && !eye && !nose && coatBall(ball)) {
      block.outlineType = -1; block.colour = 1; block.texture = ballz.textureOverride;
    }
    drawOddballzBall(surface, tables, block, index);
    for (const whisker of model.whiskers) {
      if (whisker.start !== ball) continue;
      const [endX, endY] = centre(whisker.end);
      let wy = endY;
      if (whiskerClock.whiskerPhase++ >= 30) wy = s16(wy + s16(whiskerClock.random.next()) % 5 - 2);
      if (whiskerClock.whiskerPhase === 36) whiskerClock.whiskerPhase = 0;
      const dx = s16(endX - cx), dy = s16(wy - cy);
      const slope = dy === 0 ? 1000 : Math.abs(Math.trunc(dx / dy));
      const stepX = cx < endX ? 1 : -1, stepY = cy > wy ? -1 : 1;
      const inset = Math.trunc(s16(2 * Math.max(0, r)) / 4);
      let remaining = slope, wx = cx, curY = cy;
      for (let i = 0; i < Math.abs(dx); i++) {
        if (i >= inset) surface.pixels[curY * surface.width + wx] = index(whisker.colour);
        wx += stepX;
        if (remaining-- === 0) { curY += stepY; remaining = slope; }
      }
    }
    if (lightsOn && ball === attachedBall) drawAttachment();
    if (lightsOn && !model.linesBefore) {
      let count = 0;
      while (count < 4 && links[firstLink + count]) count++;
      for (let j = 0; j < count; j++) {
        const n = links[firstLink + j];
        if (n && ++lineDone[n] >= count) drawLine(n);
      }
    }
  }
}

test('drawOddballzBallzFrame matches the allocating reference pixel-for-pixel, including recursive attachments and pool recovery', () => {
  const tables = createOddballzSpanTables(createOddballzRandom(ODDBALLZ_FUZZ_SEED));
  const rawTexture = Uint8Array.from({length: 128 * 64}, (_, i) => ODDBALLZ_RAMPS.first + ((i * 13 + (i >> 7) * 7) % 150));
  const scene = {
    tables,
    index: c => ((c * 5 + 11) & 255),
    textures: n => (n === 0 ? rawTexture : null),
  };

  function buildBodyModel({linesBefore = true, withEyes = false} = {}) {
    const count = 8;
    const lineLists = new Uint16Array(count * 4);
    lineLists.set([1, 2, 0, 0], 0);
    lineLists.set([1, 3, 0, 0], 4);
    lineLists.set([2, 3, 0, 0], 8);
    lineLists.set([4, 0, 0, 0], 12);
    lineLists.set([4, 0, 0, 0], 16);
    return {
      keyBalls: {chest: 0, butt: 2, nose: 3, nostril1: -1, nostril2: -1, tongue1: -1, tongue2: -1, jaw: -1, chin: -1, head: 1},
      eyes: withEyes ? [4, 5] : [-1, -1],
      irises: withEyes ? [6, 7] : [-1, -1],
      zShadeSlope: 35,
      linesBefore,
      lineMode: 0,
      circleMode: 0,
      pupilColour: 244,
      eyelidColour: 45,
      drawOmitted: Uint8Array.from({length: count}, (_, i) => (i === 5 && !withEyes ? 1 : 0)),
      colours: Uint8Array.of(24, 55, 86, 112, 15, 15, 244, 244),
      outlines: Uint8Array.of(244, 244, 20, 244, 244, 244, 244, 244),
      outlineTypes: Int8Array.of(-1, 0, 1, -3, 1, 0, -1, -1),
      fuzz: Int8Array.of(0, 3, 5, 1, 0, 0, 0, 0),
      extraFuzz: Int8Array.of(0, 1, 0, 0, 0, 0, 0, 0),
      textures: Int8Array.of(0, 0, -1, -1, -1, -1, -1, -1),
      textureList: [{flag: 0}],
      added: [{group: 0}],
      whiskers: [{start: 1, end: 3, colour: 200}],
      lineLists,
      linez: [
        null,
        {start: 0, end: 1, startThickness: 70, endThickness: 60, colour: -1, left: -1, right: -1},
        {start: 0, end: 2, startThickness: 80, endThickness: 50, colour: 64, left: 244, right: -1},
        {start: 1, end: 2, startThickness: 65, endThickness: 65, colour: -2, left: -1, right: 244},
        {start: 3, end: 4, startThickness: 50, endThickness: 50, colour: 92, left: -1, right: -1},
      ],
    };
  }

  const outerPose = {
    bounds: {left: -60, top: -60},
    zRange: 80,
    positions: Int16Array.of(
      -20, -10, 30,
      18, -14, 10,
      0, 22, -20,
      8, -4, -30,
      -12, -22, -15,
      24, 6, -5,
      -10, -20, -16,
      26, 6, -6,
    ),
    radii: Int16Array.of(18, 16, 20, 9, 10, 10, 4, 4),
  };
  const innerPose = {
    bounds: {left: -30, top: -30},
    zRange: 40,
    positions: Int16Array.of(
      -8, -4, 12,
      10, -6, 4,
      2, 10, -10,
      4, 0, -14,
      -6, 8, -6,
      12, 4, 0,
      0, 0, 0,
      0, 0, 0,
    ),
    radii: Int16Array.of(10, 9, 11, 6, 8, 7, 3, 3),
  };

  for (const linesBefore of [true, false]) {
    for (const attachedBall of [1, 5]) {
      const outerModel = buildBodyModel({linesBefore, withEyes: false});
      const innerModel = buildBodyModel({linesBefore: !linesBefore, withEyes: false});
      const ballz = {balls: 7, added: 1, shown: Uint8Array.of(1)};

      const actualSurface = createOddballzSurface(180, 160);
      const expectedSurface = createOddballzSurface(180, 160);
      const baseOuterState = createOddballzDrawState(createOddballzRandom(41));
      const baseInnerState = createOddballzDrawState(createOddballzRandom(73));
      // Run 35 draws so whiskerPhase crosses 30..36 and exercises randomized whisker jitter too.
      const actualOuter = copyOddballzDrawState(baseOuterState);
      const expectedOuter = copyOddballzDrawState(baseOuterState);
      const actualInner = copyOddballzDrawState(baseInnerState);
      const expectedInner = copyOddballzDrawState(baseInnerState);
      actualOuter.whiskerPhase = expectedOuter.whiskerPhase = 29;

      for (let step = 0; step < 8; step++) {
        drawOddballzBallzFrame(actualSurface, scene, {
          pose: outerPose,
          ballz,
          model: outerModel,
          drawState: actualOuter,
          point: {x: 30 + step * 2, y: 24 + step},
          state: {margin: step % 2},
          attachedBall,
          drawAttachment: () => drawOddballzBallzFrame(actualSurface, scene, {
            pose: innerPose,
            ballz,
            model: innerModel,
            drawState: actualInner,
            point: {x: 52 + step, y: 40 + step * 2},
          }),
        });
        referenceDrawBallzFrame(expectedSurface, scene, {
          pose: outerPose,
          ballz,
          model: outerModel,
          drawState: expectedOuter,
          point: {x: 30 + step * 2, y: 24 + step},
          state: {margin: step % 2},
          attachedBall,
          drawAttachment: () => referenceDrawBallzFrame(expectedSurface, scene, {
            pose: innerPose,
            ballz,
            model: innerModel,
            drawState: expectedInner,
            point: {x: 52 + step, y: 40 + step * 2},
          }),
        });
      }
      assert.deepEqual(actualSurface.pixels, expectedSurface.pixels, `linesBefore=${linesBefore}, attached=${attachedBall}`);
      assert.equal(actualOuter.random.state, expectedOuter.random.state);
    }
  }

  // Also exercise eyes + pupils + eyelids alongside an attachment on one of the eye balls, and verify exception safety.
  const eyeModel = buildBodyModel({linesBefore: false, withEyes: true});
  const eyeSurface = createOddballzSurface(180, 160);
  drawOddballzBallzFrame(eyeSurface, scene, {
    pose: outerPose,
    ballz: {balls: 7, added: 1, shown: Uint8Array.of(1)},
    model: eyeModel,
    drawState: createOddballzDrawState(createOddballzRandom(19)),
    point: {x: 36, y: 32},
    state: {eyeWiden: 2, eyelids: [35, 60], eyelidTilts: [8, -6], lookMode: 1, look: [3, -2]},
    attachedBall: 4,
    drawAttachment: () => drawOddballzBallzFrame(eyeSurface, scene, {
      pose: innerPose,
      ballz: {balls: 7, added: 1, shown: Uint8Array.of(1)},
      model: buildBodyModel({linesBefore: true}),
      drawState: createOddballzDrawState(createOddballzRandom(23)),
      point: {x: 60, y: 45},
    }),
  });
  assert.ok(eyeSurface.pixels.some(Boolean));

  const badModel = {...eyeModel, circleMode: 2};
  assert.throws(() => drawOddballzBallzFrame(eyeSurface, scene, {
    pose: outerPose,
    ballz: {balls: 7, added: 1, shown: Uint8Array.of(1)},
    model: badModel,
    drawState: createOddballzDrawState(),
    point: {x: 20, y: 20},
  }), /Circle render mode 2/);

  // Confirm lineDonePool depth recovered cleanly after the throw.
  const recoverySurface = createOddballzSurface(180, 160);
  const recoveryExpected = createOddballzSurface(180, 160);
  const recoveryModel = buildBodyModel({linesBefore: false});
  const recoveryBallz = {balls: 7, added: 1, shown: Uint8Array.of(1)};
  drawOddballzBallzFrame(recoverySurface, scene, {
    pose: outerPose, ballz: recoveryBallz, model: recoveryModel,
    drawState: createOddballzDrawState(createOddballzRandom(5)), point: {x: 30, y: 24},
  });
  referenceDrawBallzFrame(recoveryExpected, scene, {
    pose: outerPose, ballz: recoveryBallz, model: recoveryModel,
    drawState: createOddballzDrawState(createOddballzRandom(5)), point: {x: 30, y: 24},
  });
  assert.deepEqual(recoverySurface.pixels, recoveryExpected.pixels);
});

test('oddballzCreatureHitBall scalar path matches oddballzCreatureBallPoint across padding, omissions and signed-WORD wrap', () => {
  const pose = {
    bounds: {left: -25, top: 15},
    positions: Int16Array.of(
      10, -5, 20,
      12, -4, 10,
      40, 30, 5,
      10, -5, 0,
      32760, -32760, -5,
      11, -5, -10,
    ),
    radii: Int16Array.of(12, 8, 10, 14, 9, 15),
  };
  const creature = {
    state: new Int16Array(0x5cc),
    rect: {left: 100, top: 80},
    ballz: {balls: 5, added: 1},
    drawState: {order: Int16Array.of(0, 1, 2, 3, 4, 5)},
    model: {
      omitted: Uint8Array.of(0, 0, 0, 1, 0, 0),
      drawOmitted: Uint8Array.of(0, 1, 0, 0, 0, 0),
    },
    poseOf() { return pose; },
  };

  function referenceHit(c, point, paddingX = 0, paddingY = 0, rect) {
    const x = s16(point.x), y = s16(point.y);
    const padX = Math.trunc(s16(paddingX) / 2), padY = Math.trunc(s16(paddingY) / 2);
    for (let i = c.ballz.balls + c.ballz.added - 1; i >= 0; i--) {
      const ball = c.drawState.order[i];
      if (ball >= c.ballz.balls || c.model.drawOmitted[ball] || c.model.omitted[ball]) continue;
      const p = oddballzCreatureBallPoint(c, ball, rect);
      const rx = s16(pose.radii[ball] + padX), ry = s16(pose.radii[ball] + padY);
      if (x > s16(p.x - rx) && x < s16(p.x + rx) && y > s16(p.y - ry) && y < s16(p.y + ry)) return ball;
    }
    return -1;
  }

  for (const [px, py, padX, padY, rect] of [
    [135, 60, 0, 0, undefined],       // hits ball 0 (balls 5=added, 3=omitted, 1=drawOmitted are skipped)
    [165, 95, 6, -4, undefined],      // hits ball 2 with asymmetric padding
    [165, 95, -20, -20, undefined],   // negative padding shrinks hitbox -> miss
    [-32750, -32700, 4, 4, {left: 10, top: 90}], // signed 16-bit wraparound with explicit rect snapshot
  ]) {
    assert.equal(
      oddballzCreatureHitBall(creature, {x: px, y: py}, padX, padY, rect),
      referenceHit(creature, {x: px, y: py}, padX, padY, rect),
      `${px},${py}`,
    );
  }
});

test('cached DataView and Uint32Array views preserve subarray offsets and live in-place pixel mutations', () => {
  const clear = 253;
  // Two frames and two destination surfaces sharing backing ArrayBuffers at non-zero byteOffsets.
  const srcBacking = new Uint8Array(32 + 96 * 6 * 2).fill(clear);
  const framePixels = srcBacking.subarray(19, 19 + 96 * 6);
  for (let i = 0; i < framePixels.length; i++) framePixels[i] = i % 7 === 0 ? clear : (i * 11 + 3) & 255;
  const frame = {width: 85, height: 6, stride: 96, pixels: framePixels};

  const dstBacking = new Uint8Array(40 + 120 * 12 * 2).fill(9);
  const surface = {width: 120, height: 12, pixels: dstBacking.subarray(17, 17 + 120 * 12)};
  const verifyFrame = (x, y) => {
    surface.pixels.fill(9);
    drawOddballzFrame(surface, frame, x, y, clear);
    const expected = new Uint8Array(120 * 12).fill(9);
    const left = Math.max(0, -x), right = Math.min(frame.width, surface.width - x);
    const top = Math.max(0, -y), bottom = Math.min(frame.height, surface.height - y);
    for (let row = top; row < bottom; row++) {
      const from = (frame.height - 1 - row) * frame.stride, to = (y + row) * surface.width + x;
      for (let col = left; col < right; col++) {
        const ink = frame.pixels[from + col];
        if (ink !== clear) expected[to + col] = ink;
      }
    }
    assert.deepEqual(surface.pixels, expected);
    // Sentinel bytes outside dst subarray must remain untouched.
    assert.ok(dstBacking.subarray(0, 17).every(v => v === 9));
    assert.ok(dstBacking.subarray(17 + 120 * 12).every(v => v === 9));
  };

  verifyFrame(12, 3);
  verifyFrame(-10, -2);
  // Mutate mounted frame bytes in place on the same ArrayBuffer and redraw: cached DataView must read the new bytes.
  framePixels.fill(44, 0, 192);
  framePixels[5] = clear;
  verifyFrame(8, 2);

  // Repeated updateOddballzShownPicture calls on persistent aligned and offset Uint8Arrays reuse cached word views safely.
  const width = 131, height = 40;
  const palette = Uint32Array.from({length: 256}, (_, i) => ((i >> 1) * 0x010203 + 0xff000000) >>> 0);
  const backingA = new Uint8Array(16 + width * height), backingB = new Uint8Array(16 + width * height);
  const pixels = backingA.subarray(8, 8 + width * height);
  const shown = backingB.subarray(8, 8 + width * height);
  const words = new Uint32Array(width * height).fill(palette[0]);

  assert.equal(updateOddballzShownPicture(pixels, shown, words, palette, width, height), null);
  // Mutate two rows more than 16 rows apart plus the partial final word.
  pixels[width * 2 + 5] = 14;
  pixels[width * 35 + 120] = 30;
  pixels[pixels.length - 1] = 1; // shares colour with index 0 (i >> 1 === 0)
  assert.deepEqual(updateOddballzShownPicture(pixels, shown, words, palette, width, height), [5, 2, 121, 36]);
  assert.equal(shown[pixels.length - 1], 1);
  assert.equal(words[width * 2 + 5], palette[14]);
  assert.equal(words[width * 35 + 120], palette[30]);
  assert.equal(updateOddballzShownPicture(pixels, shown, words, palette, width, height), null);
});
