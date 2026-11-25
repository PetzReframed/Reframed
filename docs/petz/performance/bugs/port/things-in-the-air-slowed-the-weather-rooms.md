# A toy in the air slowed the weather rooms nearly to a stop

[Documentation](../../../../README.md) | [Performance](../../README.md) | [Bugs](../../README.md#bugs)

While a toy was in the air in a weather room, every update sorted the scene through its slow live path, which brought the game nearly to a stop. This page gives the failure, its cause, the exact fix and its measured effect.

**Things in the air (fixed).** Lifting the Case and
letting it drop, or dropping or throwing any toy, in a weather room brought the
game nearly to a stop (11 updates per second in the Beach). Measured
before the fix (main runtime, no pets): a dropped starter toy 19.6 → 1.3
updates per second, a thrown one 0.9–1.0, the Case dropped in the Beach
18.8 → 7.1; in Node (Back Yard, the saved test male cat) 1.2–3.2 s per update
while a toy was in the air, against 0.1–0.3 s otherwise. The parked particles
stayed parked. The cause was scene order (`4c1ce0`): its plain-number schedule
refused any sprite in Alpo physics modes 0 or 3 (in the air, landing), whose
depth adds `4a9980`'s ground offset, so while one toy was in the air every
update sorted through the live path. That path reads both rectangles and both
ground offsets through the virtuals for every pair in every pass, with no early
stop, over all 330–400 sprites: 77% of the update in the profile. The ground
offset is the Area's lowest horizon (`+c0`, SurfaceMap `4eb590`) under the
rectangle less `+3c0c`, which only reads. So the schedule reads it once per
row for those sprites (`native-world-scene-order.js`), when the current Area is
the base Area or one whose virtuals the port answers
(`isNativeAlpoPhysicsAreaTable` in `native-alpo-physics-area.js`); an Area
served by a callback keeps the live path. It is exact: the same comparisons and
swaps, so the same order. This is not part of the switch: with Fast weather
off, the original path gets the same exact speed-up for a toy in the air in any
room. After the fix (main runtime): the toy dropped 19.3, thrown 19.9 and the
Case dropped 19.7 updates per second (idle about 19.5); Node 0.1–0.3 s per
update with a toy in the air.
