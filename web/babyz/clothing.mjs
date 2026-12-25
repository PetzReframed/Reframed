// The clothes of a baby the page draws live (babyz/clothing.md#in-the-browser). A flat garment restyles balls the baby
// already has: FlatClothingInfo::DoPutOn gives them the garment's colors, outline, fuzz and texture, adds its size
// difference and puts its paint balls in the place of theirs, and DoTakeOff gives them back what they had (Babyz.exe
// VA 0x43dd37, 0x43e898). An added garment, a hat, glasses, a bow tie, a tail or wings, brings balls and lines of its
// own, which hang from one of the baby's balls (AddClothingInfo::DoPutOn, VA 0x43f8fd). The form holds the garments
// (tools/babyz/baby_model.py clothing_form).

// The kinds of garment the rules below name (ClothingInfo::s_ClothType, VA 0x77c2a8), and the diaper a baby gets when
// nothing covers its diaper's balls (VA 0x5975d7).
const DIAPER = 1, JUMPER = 3, SOCKS = 7, WHITE_DIAPER = "White Diaper";
// The bubble suit's garments, kinds 18 to 20, in the order BabySprite::CreateBubbleSuit puts them on (VA 0x5cb385,
// babyz/clothing.md#the-bath-on-the-pages).
const SUIT = ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"];
const suits = kind => kind >= 18;
// The kinds that keep a garment of each kind from going on: its own and those Clothing::IsBeingWorn names
// (VA 0x440afb). An added garment stops one of its own kind alone.
const REFUSED = {1: [1, 2, 3, 4, 5], 2: [2, 3, 4, 5, 6], 3: [2, 3, 4, 5, 6], 4: [2, 3, 4, 5, 6], 5: [2, 3, 4, 5],
                 6: [2, 3, 4, 6], 7: [3, 7]};
// The kinds over which a baby needs no diaper, 1 to 5: a diaper, coveralls, a jumper, a onesie or pants.
const diapers = kind => kind >= DIAPER && kind <= 5;
// CreateClothingTakenOffBaby gives the diaper's balls the color of ball 8 as the diaper comes off (VA 0x598802), and
// ForceADiaperOnIfNeeded gives them color 15 again before it puts a diaper on (VA 0x5975d7).
const DIAPER_BALLS = [66, 67, 70], SKIN_BALL = 8;
// The base of the after-tilt that every ball model gets by its turn (tools/babyz/pose_tears.py AFTER_TILT_BASE).
const TOY_TILT = -7;

// The nearest whole number, a half away from zero (VA 0x492cb0).
function rounded(value) {
  const whole = Math.trunc(value);
  return Math.abs(value - whole) < .5 ? whole : whole + Math.sign(value);
}

// Each ball an added garment brings, as its offset from the ball it hangs from, its size and its style.
// Linez::FixupAddBalls fits the garment to that ball, which the clothes under it may have grown by `growth`: the size
// the garment's first ball stands for, its base ball size, becomes half of the ball's (VA 0x4c063b).
// [Adjust Clothing] scales the fit before rounding and moves each rounded offset by the same amount.
function placedBalls({size, scales: [points, balls, base], added, adjustment}, growth) {
  const first = added[0][3];
  const fit = Math.trunc((size + growth) / 2) / ((base + first) * balls - first * balls);
  // FixupAddBalls stores both factors before multiplying the individual values (0x4c0770).
  const scale = fit * (adjustment?.[3] ?? 1), along = points * scale, byBall = balls * scale;
  return added.map(([x, y, z, diameter, ...style]) =>
    [[x, y, z].map((value, axis) => rounded(value * along) + (adjustment?.[axis] ?? 0)),
     rounded(diameter * byBall), style]);
}

// A line of an added garment whose balls are drawn from the ball `first` on, as the form's own lines are.
function shiftedLine([from, to, fill, left, right, startWidth, endWidth, outline, fuzz, mode], first) {
  return {start: from + first, end: to + first, fill, left, right, startWidth, endWidth, outline, fuzz, mode};
}

// The form of a baby that wears the garments named `worn`, from the form it has without clothes. The flat garments a
// baby can wear together restyle different balls, so their order changes nothing. `grown` holds the size each ball
// gains, for a frame that gives its balls sizes of its own. The balls of the added garments follow the baby's own, in
// the order of `worn`.
export function dressedForm(form, worn = form.clothing?.worn) {
  if (!form.clothing) return form;
  const garments = worn.map(name => form.clothing.garments[name]);
  const balls = form.balls.slice(), grown = {}, first = form.textures.length;
  const textured = number => number < 0 ? null : first + number;
  if (!garments.some(({kind}) => diapers(kind))) {
    for (const ball of DIAPER_BALLS) if (balls[ball]) balls[ball] = {...balls[ball], fill: balls[SKIN_BALL].fill};
  }
  for (const [ball, fill, outlineColor, fuzz, outline, growth, texture] of garments.flatMap(garment => garment.balls)) {
    balls[ball] = {...balls[ball], diameter: balls[ball].diameter + growth, fill, outlineColor, fuzz, outline,
                   texture: textured(texture)};
    grown[ball] = growth;
  }
  const attached = {...form.attached}, headBalls = [...form.head?.balls ?? []], lines = form.lines.slice();
  for (const garment of garments.filter(({added}) => added)) {
    const start = balls.length;
    for (const [offset, diameter, style] of placedBalls(garment, grown[garment.parent] ?? 0)) {
      const [fill, outlineColor, fuzz, outline, texture] = style;
      attached[balls.length] = [garment.parent, ...offset];
      if (garment.head) headBalls.push(balls.length);
      balls.push({diameter, shown: true, fill, outline, outlineColor, fuzz, texture: textured(texture)});
    }
    lines.push(...garment.lines.map(line => shiftedLine(line, start)));
  }
  const paintBalls = [...form.paintBalls.filter(({ball}) => !(ball in grown)), ...garments.flatMap(garment =>
    garment.paintBalls.map(paint => ({...paint, texture: textured(paint.texture)})))];
  return {...form, balls, grown, paintBalls, textures: [...form.textures, ...form.clothing.textures], attached, lines,
          head: form.head && {...form.head, balls: headBalls},
          addedGroups: form.addedGroups.concat(Array(balls.length - form.balls.length).fill(0))};
}

// An added garment as the model that the hand carries: Sprite_Clot_More::InitToy dresses the CLOTHES model of
// BabyzRez.dll in it (VA 0x699f27), which is one ball without a size, in the scales of a file that names none, and asks
// for the outline around it (VA 0x69a06d-0x69a086). That model has no species, so that AddClothingInfo::DoPutOn hangs
// the garment from its ball without the first offset and gives its balls' colors from 10 through 229 the third of
// their ramps (VA 0x43f8fd), and Linez::FixupAddBalls keeps the garment's own size (VA 0x4c063b).
export function garmentModel({palette, scales, clothing: {garments, textures}}, name) {
  const {added, lines, scales: [points, balls, base]} = garments[name], [[x, y, z]] = added;
  // The form holds the garment's scales by the baby's own.
  const toy = {points: 100, balls: 130};
  const shape = {size: 2 * base, scales: [points * scales.points / toy.points, balls * scales.balls / toy.balls, base],
                 added: added.map(([ax, ay, az, ...rest]) => [ax - x, ay - y, az - z, ...rest])};
  const ramp = color => color >= 10 && color <= 229 ? color - color % 10 + 2 : color;
  const parts = placedBalls(shape, 0);
  return {
    name, palette, scales: toy, drawSmallBalls: false, drawLinesBeforeBalls: false, outline: true, paintBalls: [],
    textures, actorTilt: {base: TOY_TILT, referenceBall: -1},
    balls: [{diameter: 0, shown: true, fill: 244, outline: -1, outlineColor: 244, fuzz: 0, texture: null},
            ...parts.map(([, diameter, [fill, outlineColor, fuzz, outline, texture]]) =>
              ({diameter, shown: true, fill: ramp(fill), outline, outlineColor: ramp(outlineColor), fuzz,
                texture: texture < 0 ? null : texture}))],
    frame: [[0, 0, 0, 0, 0, 0], ...parts.map(([offset]) => [...offset, 0, 0, 0])],
    lines: lines.map(line => shiftedLine(line, 1)),
  };
}

// What the baby wears: the garments' names, newest last, and the names of the last diaper and the last socks put on,
// which come back when the garment that took them off goes (PetzInfo fields 0x954e8 and 0x95568,
// babyz/clothing.md#putting-clothes-on). `garments` holds the form's garments, and `count` is the number of balls the
// baby has of its own, which those of the added garments follow (dressedForm).
export function createWardrobe({garments, worn}, count, {lastDiaper, lastSocks} = {}) {
  // A jumper can hide the previous diaper and socks. Only use a saved name for a matching garment on this page.
  const remembered = (kind, saved, fallback) => worn.find(name => garments[name].kind === kind) ??
    (Object.hasOwn(garments, saved) && garments[saved].kind === kind ? saved : fallback);
  let state = {worn: [...worn], diaper: remembered(DIAPER, lastDiaper, WHITE_DIAPER),
               socks: remembered(SOCKS, lastSocks, "")};
  const kindOf = name => garments[name].kind;
  const wears = kinds => state.worn.some(name => kinds.includes(kindOf(name)));
  const diapered = () => state.worn.some(name => diapers(kindOf(name)));
  const suited = () => state.worn.some(name => suits(kindOf(name)));
  const without = kinds => state.worn.filter(name => !kinds.includes(kindOf(name)));
  const unsuited = names => names.filter(name => !suits(kindOf(name)));
  // The garments worn, each with the balls it restyles or brings.
  function dressing() {
    let next = count;
    return state.worn.map(name => {
      const {balls, added = []} = garments[name];
      return [name, [...balls.map(([ball]) => ball), ...added.map(() => next++)]];
    });
  }
  return {
    diapered,
    suited,
    state: () => ({...state, worn: [...state.worn]}),
    // The balls that the clothes restyle or bring.
    balls: () => dressing().flatMap(([, balls]) => balls),
    // Clothing::PutOnNearestEmptySlot (VA 0x441ca8): false when the baby cannot take the garment. Coveralls, a jumper,
    // a onesie or pants take the diaper off, and a jumper also the socks. The baby keeps their names. A garment of
    // kinds 1 to 5 takes the bubble suit away first, whether it goes on or not (Clot::DropOnChrz,
    // VA 0x699373-0x6993e9).
    put(name) {
      const kind = garments[name]?.kind;
      if (diapers(kind)) state.worn = unsuited(state.worn);
      if (!kind || wears(REFUSED[kind] ?? [kind])) return false;
      state.worn = [...without(kind === JUMPER ? [DIAPER, SOCKS] : diapers(kind) ? [DIAPER] : []), name];
      if (kind === DIAPER) state.diaper = name;
      if (kind === SOCKS) state.socks = name;
      return true;
    },
    // Clothing::RemoveItemFromChrz (VA 0x441ff1) and what BabySprite::RunClicks does after it (VA 0x586d17-0x586fa3):
    // takes off the garment that brought `ball`, or the newest one that restyles it, a diaper only with `table`, on the
    // changing table, and returns its name, or null when nothing comes off. The bubble suit's garments do not come off
    // (VA 0x442206-0x44225e).
    take(ball, table) {
      const name = dressing().findLast(([worn, balls]) => balls.includes(ball) && !suits(kindOf(worn)) &&
                                                          (table || kindOf(worn) !== DIAPER))?.[0];
      if (name === undefined) return null;
      const kind = kindOf(name);
      state.worn = state.worn.filter(worn => worn !== name);
      if (kind === DIAPER) state.diaper = WHITE_DIAPER;
      else if (kind === SOCKS) state.socks = "";
      else if (diapers(kind)) {
        if (kind === JUMPER && garments[state.socks]) state.worn.push(state.socks);
        if (garments[state.diaper]) state.worn.push(state.diaper);
      }
      return name;
    },
    // BabySprite::ForceADiaperOnIfNeeded (VA 0x5975d7), which then takes the bubble suit's garments off
    // (VA 0x597764-0x597843).
    need() {
      if (!diapered() && garments[WHITE_DIAPER]) state.worn.push(WHITE_DIAPER);
      state.worn = unsuited(state.worn);
    },
    // What the tub takes off (babyz/clothing.md#the-bath-on-the-pages): the bubble suit goes away, and every other
    // garment comes off, the added ones and then the flat ones, each newest first (Clothing::RemoveAllClothingFromChrz,
    // VA 0x44267f). The last diaper and the last socks become White Diaper and none (VA 0x5c4389-0x5c43c4). Returns
    // the names of the garments that came off.
    takeAll() {
      const off = unsuited(state.worn).reverse();
      state = {worn: [], diaper: WHITE_DIAPER, socks: ""};
      return [...off.filter(name => kindOf(name) > SOCKS), ...off.filter(name => kindOf(name) <= SOCKS)];
    },
    // BabySprite::CreateBubbleSuit (VA 0x5cb385): a baby without the suit gets those of its garments the form holds,
    // each as PutOnNearestEmptySlot takes it. Answers whether the baby wears the suit.
    suit() {
      if (!suited()) for (const name of SUIT) if (garments[name]) this.put(name);
      return suited();
    },
    // Takes up a kept state. One that names a garment the form does not hold, or garments a baby cannot wear together,
    // changes nothing.
    wear(kept) {
      const before = state;
      state = {worn: [], diaper: WHITE_DIAPER, socks: ""};
      if (!Array.isArray(kept?.worn) || !kept.worn.every(name => Object.hasOwn(garments, name) && this.put(name))) {
        state = before;
        return false;
      }
      if (garments[kept.diaper]?.kind === DIAPER) state.diaper = kept.diaper;
      if (garments[kept.socks]?.kind === SOCKS) state.socks = kept.socks;
      return true;
    }
  };
}
