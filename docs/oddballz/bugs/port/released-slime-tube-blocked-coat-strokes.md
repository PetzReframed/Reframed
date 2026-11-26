# Handling a released Slime Tube blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

After the player lets go of the Slime Tube, an Oddball hanging from it can take it at ball 66 and start its release animation. The port ignored exposed-coat strokes during that animation even though the player's hand was free.

The native coat receiver at `10e0:0000` reaches the free-hand contact test at `10e0:0223` during this phase. The port now admits the stroke in global state 1, local state 12. The release handler returns immediately on interruption (`10b0:19e8`), so the physical tube stays attached while petting begins. A normal completion detaches the tube at `10b0:1a13` and moves into feeding.

The verified stock regression selects the shipped Quadrapus snag response for the initial pickup, releases the held tube through the playpen pointer and strokes an exposed coat point away from the tube. It observes the petting transition, temporary hand claim and preserved attachment. Petting entry advances the pose and checks the pointer again (`1160:0129`). In the replay the new pose leaves the pointer clear of the coat, so Quadrapus resumes navigation within the same update. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Stock replay](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
