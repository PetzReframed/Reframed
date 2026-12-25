// Loose food, bottles and spoons keep the Host's saved motion values through travel.
// Toss and Rest choose the utensils' friction again. Only food keeps a fixed value.
export function feedingPhysics(entry, height, food = false) {
  const {gravity, floorOffset, elasticity, friction} = entry ?? {};
  const values = {};
  if (Number.isInteger(gravity) && gravity >= 0 && gravity <= 100) values.gravity = gravity;
  if (Number.isInteger(floorOffset) && Math.abs(floorOffset) <= height) values.floorOffset = floorOffset;
  const low = food ? 15 : 75;
  if (Number.isInteger(elasticity) && elasticity >= low && elasticity <= low + 10) values.elasticity = elasticity;
  if (food && Number.isInteger(friction) && friction >= 28 && friction <= 32) values.friction = friction;
  return values;
}

export function restoreFeedingPhysics(toy, entry, height, food = false) {
  const values = feedingPhysics(entry, height, food);
  // A closet copy can come from a restored model. Clear any inherited overrides.
  for (const key of ["gravity", "floorOffset"]) {
    if (values[key] === undefined) delete toy.dataset[key];
    else toy.dataset[key] = String(values[key]);
  }
  toy.babyzPhysics = values;
  return values;
}

// Draw keeps the current frame ten pixels inside the bars (0x671b00–0x671cbc).
// A wider food frame can move the centre farther from the side.
export function cribPlace(toy, [left, , right, bottom], x) {
  const [l, , r, b] = toy.closest(".scene").dataset.cribDrop.split(",").map(Number);
  const half = Math.trunc((right - left) / 2);
  const center = Math.max(l + 10 + half, Math.min(r - 10 - half, x));
  return {center, at: [center - half - left, b - 90 - bottom]};
}

// Sprite_Crib::GetDropTest checks the held draw point and counts toys independently of babies
// (0x670fc8–0x6710cb). Spoon, Milk Bottle and Food Container set GetBaskable at 0x63c6c6, 0x69ff46 and 0x69d951.
export function dropInCrib(toy, [x, y], rect) {
  const scene = toy.closest(".scene");
  if (!scene.dataset.cribDrop) return false;
  const [l, t, r, b] = scene.dataset.cribDrop.split(",").map(Number);
  if (x < l || x >= r || y < t || y >= b || scene.querySelectorAll("[data-crib-x]").length >= 10) return false;
  const {center, at} = cribPlace(toy, rect, x);
  toy.dataset.cribX = String(center);
  toy.setAttribute("transform", `translate(${at[0]} ${at[1]})`);
  return true;
}

// A room entry always has a checked translation. Only a saved crib member can
// reclaim a spot there. A loose toy can have the very same coordinates.
export function restoreFeedingToy(toy, rect, [x, y], crib) {
  if (crib === true) {
    const point = [Math.trunc(x + (rect[0] + rect[2]) / 2), Math.trunc(y + (rect[1] + rect[3]) / 2)];
    if (dropInCrib(toy, point, rect)) return;
  }
  toy.setAttribute("transform", `translate(${x} ${y})`);
}

// The hand lifts the toy above the bars. A cancelled grab or a Kitchen save
// before release still needs its earlier place.
export function liftFromCrib(toy, at) {
  if (toy.dataset.cribX === undefined) return;
  toy.babyzCribLift = {x: toy.dataset.cribX, at};
  delete toy.dataset.cribX;
}

export function finishCribLift(toy, cancel) {
  if (!toy.babyzCribLift) return;
  if (cancel) toy.dataset.cribX = toy.babyzCribLift.x;
  delete toy.babyzCribLift;
}
