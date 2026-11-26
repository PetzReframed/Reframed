# Tug, pickup and swat plans

[Documentation](../../README.md) | [Pets](README.md)

How a tug script targets a sprite and steers the pet, what counts as completion of a step and of the plan, and the native tug, pickup and swat acquisition plans.

## Tug script targeting and plan continuation

### `targetSprite4` is a target-reference command

The original SCP descriptor table identifies opcode `0x40000061` as
**`targetSprite4`**, with four operands and type signature `o###`.
Opcode `0x40000063` is the zero-operand `endPos` marker.
The main `PopScript` dispatch maps the former through index 57 to
`0x4844b7`; this is not part of the separate block-command sub-switch.

The first operand is passed to virtual slot `0x118`,
`CharacterSprite::GetSpritePtrFromGenericType` (`0x4b6950`).
For signed values >= 100, that helper searches the registered sprite
array and returns the first object whose 16-bit `+0x3694` matches.
No match returns null. Smaller values use generic-token handling; negative
values return null rather than becoming large unsigned IDs.
Thus the tug stream's sign-extended cursor word is a **sprite identifier**,
not a yaw angle.

The handler has two materially different paths:

| First operand | Native effects |
| --- | --- |
| Nonzero | Resolve the sprite; update the smart target reference at root `+0x3368` (payload `+0x3374`); store focus width, height and divisor at `+0x305c`, `+0x3060`, `+0x3064` |
| Zero | Unlink and clear the target reference if non-null; consume operands 2/3/4 without assigning those parameter fields |

The nonzero path still stores the three parameters if lookup returns
null, or if the resolved pointer is unchanged. Changing the pointer
preserves the native link-list detach/relink operations; it is not just
a raw pointer write.

On the zero path, the three ignored operands still pass through the
literal/random-value reader. A `0x4000002f` marker invokes
`Stack::ResolveRand` even though the result is discarded. The actual
tug clear packet contains literal zeros, so it needs no such operand draws.

Consequently, the `0xcb` to `0xd3` sequence is:

1. Set the yaw Fudger's aim rate to 100.
2. Queue `targetSprite4(cursorId, pet[0x3e04], pet[0x3e08], 3)`.
3. Push unified action `0xd3`.
4. Queue `targetSprite4(0, 0, 0, 0)`.
5. Invoke the existing script advancement gate.

This brackets the queued action with target setup/clear; it is **not**
a pair of immediate rotation assignments. In particular, the clear
packet does not reset the three stored parameter fields to zero.
The following consumer trace establishes what those parameters do.

### Live target steering and focus-hit reporting

The target consumer at `0x484ac9` is part of the tail of
`ScriptSprite::PopScript`, after script advancement and its exhaustion
check. A null target skips this block. Otherwise, it:

1. Gets the target's virtual hold point (`0x034`).
2. Calls the actor's `SetTargetLocation(point)` (`0x0c0`).
3. Calls `MakeFocusRectBall` (`0x0d0`) using the actor's **key-ball entry
   0**, stored focus width/height, and stored divisor.
4. Rereads the target reference and gets its virtual hold point again.
5. Tests that second point against the rectangle; a hit adds return
   mask **`0x02` (bit 1)** without replacing other result bits.

Do not collapse the two hold-point calls into a single cached sample.
The target-reference field `+0x3374` is also distinct from the later
eyes/head tracking reference at `+0x3384`.

The point test is half-open on both axes:

```text
left <= target.x < right
top  <= target.y < bottom
```

The native `PopScript` return preserves that mask. It is **not** the
script-completion mask `0x01` (bit 0); the two can coexist. The
user-tug state tests only mask `0x01` after its same-tick gate, so entering
the focus rectangle does not by itself finish that state.

### Yaw steering uses a different key ball

`SetTargetLocation` (`0x480a70`) projects **key-ball entry 9**, using
the current BallState and a copy of the actor's virtual draw rectangle.
The key-ball table starts at model metadata `+0x874`; entry 9 is at
`+0x898`. These are LNZ `[Key Balls]` entries, **not universal-ball
indices**. In particular, steering and focus projection use different
entries; neither should be replaced with the tug toy's mouth selector.

Let K be that projected steering point and T the target hold point:

```text
dx = K.x - T.x
dy = K.y - T.y
yawAim = NormalizeAngle(roundHalfAway(atan2(dy, dx) * 256 / (2*pi)) + 64)
```

The +64 occurs **after** signed half-away rounding. If both differences
are zero, the helper leaves the existing aim untouched. Otherwise it
calls only `SetAimTarget` on the yaw Fudger at root `+0x1e0`; it does not
force the current angle or replace the previously selected aim rate.
The full-turn constant comes from `0x5aa770`, copied to `0x668ae8`
by the registered initializer at `0x47e640`.

### Focus dimensions and orientation-dependent offset

`MakeFocusRectBall` (`0x47f6f0`) projects the supplied model ball using
the current BallState/draw rectangle, then delegates to `MakeFocusRect`
(`0x47f630`, virtual `0x0cc`). The three numeric command operands are:

- **w**: rectangle width, stored at root `+0x305c`.
- **h**: rectangle height, stored at root `+0x3060`.
- **d**: depth divisor, stored at root `+0x3064`.

`ResetParams` initializes d to **4**; the tug setup packet overrides it
with **3**. The rectangle helper performs a signed integer division by d
with no local zero-divisor guard.

It normalizes the **current** pitch (`+0x31fc`) and yaw (`+0x31f8`),
not the Fudgers' newly requested aims. The rectangle's center is offset
from the projected focus point P:

```text
R = trunc(sqrt(w*w + h*h))
D = truncDiv(R, d)
offsetX = truncDiv(sin256[yaw] * cos256[pitch] * D, 65536)
offsetY = truncDiv(sin256[pitch] * D, 256)
center = P - (offsetX, offsetY)
halfWidth = truncDiv(w, 2)
halfHeight = truncDiv(h, 2)
rect = (center.x - halfWidth, center.y - halfHeight,
        center.x + halfWidth, center.y + halfHeight)
```

Here `truncDiv` rounds toward zero, including negative values. The
hypotenuse squares/sum are evaluated in x87 floating point, **not** as
32-bit integer products. Its truncated result is used as a signed
32-bit integer; the displacement products and coordinate arithmetic
use native 32-bit intermediates. Do not move those products into floating
point or replace signed truncation with floor division.

The sine/cosine tables are the native 256-scaled, half-away-rounded
tables initialized by `InitMath`. Their centered pointers are
`0x669070` and `0x669474`, respectively.

Positive odd sizes lose the unmatched pixel: w=101, h=51 produces
100-by-50 bounds, not 101-by-51. A half-size of zero yields an empty
axis under the half-open hit test. There is no local size clamp or
extra inclusive-edge pixel.

Target steering and this hit test happen **before** the later
`UpdateFudgers` call at `0x485167`. The focus rectangle therefore does
not predict the rotation just requested by the yaw helper. Clearing
the target stops subsequent steering/hit checks but does not reset
the saved parameters or the last yaw aim.

Ten regressions cover both live samples, the two key-ball entries,
signed yaw rounding, focus projection, floating-point hypotenuse versus
integer displacement arithmetic, signed half-sizes, half-open hit
boundaries, return masks, update order, defaults and trig provenance.
This documents shared behavior without adding browser runtime support.

### Step completion is not the same as whole-plan success

The GoalManager's active GoalToken is at manager `+0x14`. Its PlanToken
starts at GoalToken `+0x40`, so the field written by
`SetPlanStepStatus(3)` at GoalToken `+0x74` is PlanToken **`+0x34`**.
Do not confuse it with the whole-goal status at GoalToken `+0x34`.

`SetPlanStepStatus` immediately calls `UpdateGoals` through slot `0x014`.
If goal processing is disabled (manager byte `+0x20` is zero), that method
returns without dispatching the plan; the status write still happened.
For an active goal with goal status 1, `UpdateGoals` passes the embedded
PlanToken to `UpdatePlan` (`0x51cbd0`).

`UpdatePlan` interprets the plan status before dispatching:

| PlanToken `+0x34` | Relevant transition |
| --- | --- |
| 3 | `MoveToPhase(token, 2)` |
| 4 | `MoveToPhase(token, 3)` |
| 5 | `AdvanceToNextStep(token)`, set status 1 and resume index `+0x4c` to -1 |

The position at PlanToken `+0x38` combines a step and one of four phases.
`MoveToPhase` replaces its signed remainder modulo 4 with the requested
phase. `AdvanceToNextStep` removes that remainder, adds 4, and zeros
the step counters at `+0x48` and `+0x40`. `MoveToPhase` does not reset
those counters. Preserve signed C++ remainder semantics rather than
substituting an unsigned mask for all inputs.

Dispatch goes through pet virtual `DispatchPlans`, then `MapPlan`
(identity in the base pet table), and the registered plan's virtual
`Execute`. The registry validates the numeric index and non-null entry.
Neither the manager nor this dispatcher hard-codes a next pet state.

### `PlanTugOnSprite` continues to reward/success

The plan's primary table is `0x5bf080`; slot `0x004` resolves to the
exported `PlanTugOnSprite::Execute` at `0x56d060`. Its user-tug step
has this verified sequence, assuming callbacks retain the same plan ID:

| Position at PlanToken `+0x38` | Behavior |
| --- | --- |
| `0x08` | Save resume index 0 and call `UserTugSprite1(token[0x14])` |
| `0x09` | Ongoing phase; common logic can fail if that sprite enters a container |
| `0x0a` | Completion phase; common logic sets plan status 5 and synchronously calls `UpdatePlan` again |
| `0x0b` | Failure phase; common logic calls `PlanFailure` |
| `0x0c` | Obtain the active goal's target, call `HandleRewarded(target, emptySprite, true, false)`, then `PlanSuccess` |

After entry at `0x08`, the manager's post-dispatch rule moves a phase-0
position to phase 1. A later tug-state status-3 request therefore moves
`0x09` to `0x0a`; the nested status-5 update advances to `0x0c`.
This is a synchronous chain of calls, not necessarily one phase per
game tick. The plan checks its saved ID against token `+0x04` before
its common phase logic, guarding against callbacks that change the plan.

`PlanSuccess` writes **whole-goal** status 3 and calls `UpdateGoals`
again. This is distinct from the original **plan-step** status-3 write.
All three local completion sites in the user-tug state request the same
step status, despite their differing animations and cleanup timing.

This establishes the continuation when this plan owns the user-tug step,
not every possible caller's plan or the next goal's eventual pet state.
The gated reward path is traced below. Approach/pet-to-pet control flow is
included in the [bounded execution projection](#native-tug-goal-and-plan-execution).
Next-goal selection, actual movement and complete ownership cleanup remain external.

Ten native regressions pin command descriptors/dispatch, nonzero and
zero target handling, signed ID lookup, manager processing gates, status
dispatch and phase arithmetic, registry routing, and the tug plan's
entry/completion/reward path.
That research did not change browser runtime or original game files; the later
browser control-flow implementation is described next.

### Native tug goal and plan execution

[`tug-execution.js`](../../../web/petz/tug-execution.js) implements the recovered
`GoalTugOnSprite::Execute`, `GoalManager::UpdatePlan`, phase helpers,
`SetupGoToStep`, mapped registry dispatch, success/failure notification order,
and every switch/common branch of `PlanTugOnSprite::Execute`.
It mutates caller-owned **projection** tokens and actor fields; the separate
[`tug-execution-probe.js`](../../../web/petz/tug-execution-probe.js) clones its entire input
before invoking these primitives. Existing candidate-filter modes are unchanged.

`createTugExecution(actor, world, nextRandom)` exposes `executeGoal`,
`executeTugPlan`, `executePickUpPlan`, `executeSwatPlan`, `updatePlan`, `setupGoToStep`, `moveToPhase`,
`advanceToNextStep`, `planSuccess`, `planFailure` and an ordered control trace.
Callbacks are synchronous and receive live references. This preserves plan-ID
replacement guards, active-goal reloads after cleanup, and callback-modified
positions. A 512-entry control budget explicitly rejects runaway callback cycles.
Missing reached readers, invalid numeric/boolean results and unsupported probe
plans report errors rather than silently succeeding.

`createTugPlanToken(primary, secondary)` constructs the represented subset of
native initialization: ID/position/resume and fields `28/2c/30` start at -1;
status, both tick/seconds counters and retry field `58` start at zero.
It does not implement intrusive smart-reference ownership or every token field.

Goal status 0 always sets byte `139`, reads the holder, then checks strong and
ordinary containers. A strong container ends with whole-goal status 5.
Otherwise the handoffs are:

| Situation | Goal stage | Embedded plan ID | Other writes |
| --- | --- | --- | --- |
| Ordinary container | 0 | `0x60` | Preserve goal field `28` |
| No holder | 1 | `0x40` | Goal field `28` = 1; plan fields `28/2c` = 1/0 |
| Actor holds target | 2 | `0x6a` | Goal field `28` = 1; byte `138` = 1 |
| Other holder | 2 | `0x6a` | Goal field `28` = 0; byte `138` = 1 |

Whole-goal status 3 restarts stages below 2, otherwise ends at 5. Status 4
rechecks the holder against a fresh cursor; a match restarts the active goal,
otherwise ends at 5. Restart writes status 0 to a freshly read active goal
and requests `UpdateGoals`; it does not invent a new selected goal.

Every plan update first increments both signed 32-bit tick counters, then
computes seconds using truncation toward zero of ticks / 20. Status 0 resets
position to zero; status 2 resumes at phase zero, or at its explicit resume
position with step counters cleared. Statuses 3/4/5 follow the table above.
Post-dispatch phase zero advances to phase one, even after a callback changes
the plan ID. Step changes use signed quotient comparison and call manager
slot `0x28`, identified as **`PrintOutGoals`**, not a gameplay transition.
Invalid mapped indices or null entries appear explicitly as `notDispatched`.

The complete tug branch projection includes:

- User entry resets locomotion by request, writes fields `3d60/3d68/3d64`
  as -64/64/64, samples native chance 50 for byte `3d70`, then requests locomotion.
  Position 4 requests `WaitAndWatchSprite3(primary, 222, false)` and `EyesMean`.
  Position 5 fails after cursor release, restarts unless the reached result is
  **exactly byte 1**, and enters user tug only when mouth distance is **below 20**.
  Position 6 retries position 4, rather than advancing past it.
- A pet secondary on initial status 0 jumps synchronously to position 44.
  Active affinity type 0 requests `EyesMean`; size field `3e04` is doubled with
  wrapping into `3d5c`, byte `3d71` is cleared, and locomotion targets the pet.
- Position 48 chooses -64 when `field3e04 <= wrap(shell2b4 - rect.right)`,
  otherwise +64. The native stack output begins at `esp+18`; the comparison
  reads `esp+20`, i.e. **right**, not the decompiler's apparent left member.
  Signed subtraction and native absolute-value overflow are preserved.
  A difference **below 25** enters position 52; otherwise request rotation,
  check the saved plan ID, request looking, and write actor field `303c` = 4.
- Position 51 fails only above **10** step seconds, otherwise retries the turn.
  Position 52 requests secondary event **33** with `(empty, actor)`, then
  actor action **266** against that secondary. Position 53 fails only above
  **5** retries. Position 54 increments the signed retry counter and immediately
  repeats position 52: six completions can therefore queue six retries before
  the next ongoing update fails.
- Positions 12 and 56 read the active goal's primary, request
  `HandleRewarded(primary, empty, true, false)`, then run success notification.
  Cleanup is requested **before** re-reading the active goal and writing its
  whole-goal status 3 (or 4 on failure), followed by `UpdateGoals`.

The `/scripts` execution form accepts at most 256 explicit `goal`, `plan` or
`goto` operations. Optional `status` and `goalStatus` are injected observations,
not animation outcomes. `goto` supplies `position` and invokes the synchronous
native helper. The default user sequence produces positions
`-1, 1, 5, 9, 13, 13`, then whole-goal status 5.
For a pet sequence set both secondary references to `"partner"` and use
`goal`, `plan` with `goalStatus:1`, `plan` with `status:3`,
`plan` with `status:5`, then `goal`: positions are `-1,45,53,57,57`.
These externally supplied statuses are deliberately separate from real playback.

The probe's bounded registry has 107 slots and enables ID 106 by default.
Optional `useNativeAcquisitionPlans: true` also enables IDs 64 and 96, as
described below. Other in-range entries throw as unsupported, not as native null registrations.
This is a fixture, **not** the recovered global registry size. Context uses the
native holder/container readers, while affinity reuses saved active-affinity
lookup. Mouth distance, reached byte, rotation, shell width and draw rectangle
remain supplied observations. By default, effects appear in `requests`; no request plays
an action, moves a sprite, learns, changes ownership or runs the full scheduler.
In the default mode, merely requesting reward consumes **no reward RNG**.
The optional [native reward-learning mode](learning-and-preferences.md#native-tug-reward-learning-and-preference-feedback)
below executes its fixed-strength learning path against cloned memory.
No game, save, browser storage or network write is performed.

Evidence pins `GoalTugOnSprite::Execute` at `0x5505d0` (ordinal 3667),
`SetupGoToStep` at `0x51cd50` (6324), complete tug code/switch tables at
`0x56d060`, the pet primitive table, and failure cleanup at `0x51bb80`.
Cached checksum-bound Ghidra output was corroborated with original x86,
including the rectangle correction. Coverage includes 35 script groups and
five native regressions; the recorded validation run passed 448 script groups,
76 save-parser groups and 149 native/server tests. User and pet execution,
input isolation, reset/error recovery, unique control IDs and unchanged
filter/favorite workflows pass at 390 and 1280 pixels.

### Native pickup and swat acquisition plans

The execution driver includes every recovered switch/common branch of
`PlanPickUpSprite::Execute` (plan 64) and `PlanSwatSprite::Execute` (plan 96).
These are the two earlier-stage plans selected by the tug goal for loose and
ordinarily contained targets. The separate execution probe enables them only
with `useNativeAcquisitionPlans: true`; existing default behavior is unchanged.
The **Load loose-toy pickup** and **Load contained-toy swat** buttons supply
complete synthetic templates through `createTugAcquisitionSample(kind)`.

Pickup projects the following control paths:

- Initial empty-target rejection; a ledge target requires dog adjective 1 and
  biorhythm 8 at least **12**, even if its ledge is disabled. The ledge pointer
  is reloaded after these readers. Attachment checks independently map balls
  **3** and **20** before choosing immediate success or floor pickup.
- Ordinary entry requests detach/reset, consumes chance **10**, and writes the
  sleep, locomotion, holder-cone and shelf-retry fields. Ongoing blend docking
  requires byte `3d88` **exactly 1** and target speed **exactly 0**. Completion
  chooses held-target waiting, pounce (speed **above 5**) or bounce docking.
- Pickup action **76**, and floor actions **90/91**, preserve the original
  target reference while optional consumption clears plan and matching active
  goal references. Active-goal and empty-singleton readers remain ordered.
  Floor pickup captures its consume flag before the dog-neutral predicate.
- Held-target action **610** retries until the holder disappears, distance
  exceeds wrapped `field3e04 * 2`, or incremented patience exceeds wrapped
  `MapTraitToRange(actor, 2, 8, 2) * 20`. Resets and failures are explicit requests.
- Ledge approach subtracts **25 from x**, queries floor height using that point,
  and requests proxy placement at `(x, floor + 5)`, with signed wrapping.
  Docking maps ball **6**; its retry fails only above **10 step seconds**.
  The plan forwards its saved ledge reference to leaning; the action-entry
  primitive below ignores that argument. Terminal positions **28/48** reward
  before success.

An apparent actor-holder success shortcut is deliberately **not repaired**:
the original x86 tests the same position for `< 16` and `>= 24`, an impossible
conjunction. Actor ownership therefore skips the common container rejection
but does not independently grant success. Unresolved virtual predicates remain
named `predicate398`, `predicate39c` and target `predicate0c`; these names do
not claim recovered semantics.

Swat always queries the ordinary cone before other work. Initial contained
targets sample inclusive **20..30 seconds**, then query the shelf cone.
Uncontained targets first consume chance **50**, then sample inclusive
**10..15** or **10..30**. Re-entry does not resample the duration. Its approach
uses half the actor size, except that a shelved target's `y - case.rect.top`
**below 100** selects full size. Position 4 requests swatting; an uncontained
target beyond the actor size retries approach and transfers the shelf flag.
Position 8 rewards. The ongoing total-time deadline is strict `>` and means
**success**, before mouse/container rejection. Both plans preserve the common
saved-ID guard, callback-modified positions and signed phase arithmetic.

The probe adds explicit `acquisition` observations, per-sprite `scene` inputs
and a named `ledges` map. Reached missing readers fail visibly. Ledge age uses
the shared native pet-biorhythm reader; geometry uses the shared spatial
readers, including shelf substitution. The sample's mapped balls, cone values,
patience result and floor height are supplied observations, not recovered
implementations of those primitives.

Pickup's default positions are `-1,1,9,13,29,29`; swat's are `-1,1,5,9,9`.
Both end at whole-goal status **0**, requesting an earlier-stage restart.
They do **not** attach the toy, move sprites, play an action or run the full
goal scheduler. The full synthetic ledge route also passes:
`-1,37,41,45,49,49`, with no locomotion random sample.
Enabling `useNativeRewardLearning` shares the same random stream and updates
only cloned associations, just as in the tug plan.

Evidence covers pickup at `0x562960` (ordinal 3736), its complete code and
switch tables through `0x5634b0`, and swat at `0x56be60` (3767), through
`0x56c183`. Cached Ghidra analysis is corroborated with original x86, including
the impossible shortcut at `0x562c35..0x562c46`, juvenile constant at
`0x4db210`, ledge geometry at `0x563253`, floor-action argument order at
`0x563107`, shelf rectangle top at `0x56bf9d`, and deadline at `0x56c054`.
Coverage includes **38 script groups and five native regressions**:
**512 script groups, 76 save-parser groups and 157 native/server tests** pass.
Both acquisition templates, reward mode, reached-input errors, reset,
desktop/mobile layout and unchanged filter/favorite workflows pass at
390 and 1280 pixels. Original executable and toy assets remain read-only.
