// The clothes of a baby the page draws live (babyz/clothing.md#in-the-browser). A flat garment restyles balls the baby
// already has: FlatClothingInfo::DoPutOn gives them the garment's colors, outline, fuzz and texture, adds its size
// difference and puts its paint balls in the place of theirs, and DoTakeOff gives them back what they had (Babyz.exe
// VA 0x43dd37, 0x43e898). The form holds the garments (tools/babyz/clothing.py clothing_form).

// The kinds of garment the rules below name (ClothingInfo::s_ClothType, VA 0x77c2a8), and the diaper a baby gets when
// nothing covers its diaper's balls (VA 0x5975d7).
const DIAPER = 1, JUMPER = 3, SOCKS = 7, WHITE_DIAPER = "White Diaper";
// The kinds that keep a garment of each kind from going on: its own and those Clothing::IsBeingWorn names
// (VA 0x440afb).
const REFUSED = {1: [1, 2, 3, 4, 5], 2: [2, 3, 4, 5, 6], 3: [2, 3, 4, 5, 6], 4: [2, 3, 4, 5, 6], 5: [2, 3, 4, 5],
                 6: [2, 3, 4, 6], 7: [3, 7]};
// The kinds over which a baby needs no diaper, 1 to 5: a diaper, coveralls, a jumper, a onesie or pants.
const diapers = kind => kind >= DIAPER && kind <= 5;
// CreateClothingTakenOffBaby gives the diaper's balls the color of ball 8 as the diaper comes off (VA 0x598802), and
// ForceADiaperOnIfNeeded gives them color 15 again before it puts a diaper on (VA 0x5975d7).
const DIAPER_BALLS = [66, 67, 70], SKIN_BALL = 8;

// The form of a baby that wears the garments named `worn`, from the form it has without clothes. The garments a baby
// can wear together restyle different balls, so their order changes nothing. `grown` holds the size each ball gains,
// for a frame that gives its balls sizes of its own.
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
  const paintBalls = [...form.paintBalls.filter(({ball}) => !(ball in grown)), ...garments.flatMap(garment =>
    garment.paintBalls.map(paint => ({...paint, texture: textured(paint.texture)})))];
  return {...form, balls, grown, paintBalls, textures: [...form.textures, ...form.clothing.textures]};
}

// What the baby wears: the garments' names, newest last, and the names of the last diaper and the last socks put on,
// which come back when the garment that took them off goes (PetzInfo fields 0x954e8 and 0x95568,
// babyz/clothing.md#putting-clothes-on). `garments` holds the form's garments.
export function createWardrobe({garments, worn}) {
  let state = {worn: [...worn], diaper: worn.find(name => garments[name].kind === DIAPER) ?? WHITE_DIAPER,
               socks: worn.find(name => garments[name].kind === SOCKS) ?? ""};
  const kindOf = name => garments[name].kind;
  const wears = kinds => state.worn.some(name => kinds.includes(kindOf(name)));
  const diapered = () => state.worn.some(name => diapers(kindOf(name)));
  const without = kinds => state.worn.filter(name => !kinds.includes(kindOf(name)));
  return {
    diapered,
    state: () => ({...state, worn: [...state.worn]}),
    // The balls that the clothes restyle.
    balls: () => state.worn.flatMap(name => garments[name].balls.map(([ball]) => ball)),
    // Clothing::PutOnNearestEmptySlot (VA 0x441ca8): false when the baby cannot take the garment. Coveralls, a jumper,
    // a onesie or pants take the diaper off, and a jumper also the socks. The baby keeps their names.
    put(name) {
      const kind = garments[name]?.kind;
      if (!kind || wears(REFUSED[kind])) return false;
      state.worn = [...without(kind === JUMPER ? [DIAPER, SOCKS] : diapers(kind) ? [DIAPER] : []), name];
      if (kind === DIAPER) state.diaper = name;
      if (kind === SOCKS) state.socks = name;
      return true;
    },
    // Clothing::RemoveItemFromChrz (VA 0x441ff1) and what BabySprite::RunClicks does after it (VA 0x586d17-0x586fa3):
    // takes off the newest garment that restyles `ball`, a diaper only with `table`, on the changing table, and returns
    // its name, or null when nothing comes off.
    take(ball, table) {
      const name = state.worn.findLast(worn => garments[worn].balls.some(([styled]) => styled === ball) &&
                                               (table || kindOf(worn) !== DIAPER));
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
    // BabySprite::ForceADiaperOnIfNeeded (VA 0x5975d7).
    need() {
      if (!diapered() && garments[WHITE_DIAPER]) state.worn.push(WHITE_DIAPER);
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
