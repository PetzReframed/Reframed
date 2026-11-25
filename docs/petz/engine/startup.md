# Native start-up sequence

[Documentation](../../README.md) | [Engine](README.md)

The order in which the original program initialises its globals, state machine, managers and emotions, and the host bindings the port must supply before the first update. Pet construction has its own page.

## Native initialization and global state machine

[native-pet-initialization.js](../../../web/petz/native-pet-initialization.js) implements
`PetzInternals::Init` (`0x4d0800`, receiver pet+`0x3e04`) and
`SocialAwareness::Init` (`0x576c10`, receiver pet+`0x3f38`). These operate on
existing constructed storage, not a zero-filled replacement actor. They retain
untouched bytes, normalize the old byte by equality to one, consume the original
single raw RNG draw, detach live references without invented release callbacks,
and destroy vector entries in forward order before clearing their counts.
Vector allocations/capacities and embedded reference identities survive.

[native-pet-state.js](../../../web/petz/native-pet-state.js) also provides the actual base
StateMachine constructor and inlined GlobalPetStateMachine constructor. The base
constructor leaves requested state `+8` and timestamp `+34` untouched; it does
not infer initial values for them.

The object at pet+`0x3d54` is **EmotionManager, not a drive manager**:
`InitPetSprite_SetPetManagers` constructs it at `0x4ff2c0`; its update slot is
`UpdateEmotions` (`0x4ff4c0`). Per-pet execution defaults to the recovered
manager implementation; `updatePetEmotions` remains an explicit host override.

The object at pet+`0x3d48` is **GlobalPetStateMachine, not a trait manager**.
The per-pet update calls `updatePetGlobalState` and defaults to its recovered
state update. Its original vtable's dispatch slot points to the verified
`RET 8` at `0x559cd0`; retaining that empty method is original behavior, not a
placeholder for trait simulation. Unknown dispatch tables require a real
consumer and fail explicitly if absent. The embedded pet state machine at
`+0x3d00` remains distinct and continues actual pet-state dispatch.

## Full startup sequence

[native-pet-bootstrap.js](../../../web/petz/native-pet-bootstrap.js) implements the outer
InitPetSprite sequence (`0x4d1a50..0x4d268c`), rather than inferring stage order
from a test fixture:

1. Internal reset, Alpo/Host initialization and species adjectives.
2. State-machine, utility-sprite, Fudger and base-variable stages, followed by
   script loading and PetzInfo loading.
3. Missing genome/text/comment/ancestry creation, personality creation,
   biorhythm loading and interaction-history destruction.
4. Debug-window gates around manager startup, global state1, trait8 read,
   Linez update and personality knowledge of self/cursor/case.
5. Separate time reads, drama/matchmaker setup, pregnancy trait adjustments and
   world insertion.
6. Fresh admission-mode checks: enable goals, choose the original off-screen
   point, push UAction1 and add Goal95/priority99; otherwise disable goals and
   request state14.

The global request reuses the actual base transition with the global receiver;
it does not temporarily replace the pet's state machine. Entrance selection
retains the repeated 50-percent check on the side branch, inclusive raw-rand
range and zero-width no-draw case. Reference temporaries, fresh singleton/data
reads, GUID byte copying, integer division and partial-failure ordering are
covered by tests.

**This orchestrator is not a replacement implementation of its consumers.**
The initializers' resource/registry consumers, utility sprites (`0x4d0a10`),
resource/script/PetzInfo loading, genetics/ancestry/personality, diagnostics,
drama, scene insertion, drawing and reached goal/plan behavior still
need their real reached services. Missing services fail explicitly. It does not
bootstrap the main application's scalar save state into a native game actor.

[native-host-initialization.js](../../../web/petz/native-host-initialization.js) supplies
the actual Host initializer (`0x4c0790`) by default, with RTTI-proven pet/Alpo
casts, byte-string names and signed IDs, enabled/type stores, pointer-vector
growth and the OnceOnly option routine (`0x4c08e0`). Existing backing and
flat execution aliases stay live. Option read/write services remain required;
they must use real configuration storage. The known Host/Alpo/Character/Pet
OnceOnly setter is the original empty `RET 8`, not an invented successful
fallback. Unknown RTTI and virtuals require explicit dispatch.

The OnceOnly marker records the current species mode, not cumulative fill
history. Both published runtimes pass Family Room Catz/Dogz-to-Both upgrades
and a second Both-mode refresh, with stock counts 4 → 6 → 6. Complementary
stock precedes saved-row loading; the observer verifies original signed-WORD
EnsureUniqueID collision handling rather than assuming immutable session IDs.
Saved selectors, 37 properties and rectangles remain exact, the second refresh
preserves IDs, and native Close releases all tracked owners. These checks use
resource-catalog availability through the normal species loader, without native
state or RNG assignment. Downgrade/re-upgrade cycles remain source inference,
not observed browser coverage. See [Family Room species upgrades](../testing/rooms-general.md#family-room-species-upgrades).

## Manager allocation and ownership

[native-pet-managers.js](../../../web/petz/native-pet-managers.js) implements SetPetManagers,
GoalManager construction/initialization, allocation-backed EmotionManager
construction, StochasticsManager construction and CharacterDebugManager owner
binding, in native allocation order. It reuses the shared allocation/free/time
services, including zero-size allocations and the Stochastics constructor's
separate temporary allocation/free.

GoalManager owns ten stable GoalTokens, an embedded last-goal token and its
history allocation. Goal/Plan initialization is shared with petting cleanup;
bulk zeroing happens before element construction without replacing embedded
reference identities. Manager construction leaves goal execution disabled (`flag20=0`),
as the original constructor does: it does not invent activation or AI goals.
Goal diagnostics and non-default vector growth/destruction remain explicit
reached consumers. Null Goal/Emotion/Debug manager allocations are stored before
their initialization fails; a null Stochastics allocation permits the subsequent
debug-manager allocation, matching the original.

The parameterized GoalToken constructor (`0x51a460`) is also a bootstrap
default. It reuses Plan construction while preserving both nested layers of
by-value sprite-reference copying, the original retirement order, three
parameters and the final priority store.
[native-goal-insertion.js](../../../web/petz/native-goal-insertion.js) supplies the full
GoalManager insertion body (`0x51b7c0..0x51bae1`), the bootstrap default.
It preserves ten stable token slots, native priority/tie ordering, duplicate
removal quirks, suspension/history decisions, owner interruption and immediate
update delivery. Copy/removal logic is shared with petting cleanup rather than
duplicated. The owner's `field3ef4` pointer is a live alias of the constructed
`field3ee8.fieldc` reference, not a separately seeded null.
Disabled managers can receive the real entrance goal without activating AI.
Enabled managers immediately reach their actual history and goal/plan dispatch
services; those behavior implementations are still required.

Composition tests run actual PetSprite, AlpoSprite, ScriptSprite, Sprite, PetzInfo,
three LnZ receivers and manager construction together without a deeper
constructor substitute. They then initialize Alpo identity and run the actual
species-specific ScriptSprite default through state-machine setup, verifying
all eleven distinct 5,000-word stacks, the shared 150-word selector backing,
exact RNG consumption and subsequent Fudger startup. Only the unreconstructed
resource/configuration/registry consumers are explicit test boundaries.
The same composition constructs/initializes Ballz, retains the LnZ link,
allocates four real frames and separate 954-byte scratch/600-byte selector
storage, and inserts Goal95 into the disabled native manager. Active bootstrap
tests verify delivery to the remaining behavior-dispatch boundaries.
Separate tests cover
startup orchestration using explicit external resource/world boundaries and
pass live LnZ limit changes through base startup, actual Host initialization and
the native parameterized entrance-goal constructor.
This verifies shared ownership, not complete main-game actor activation.

## Emotion ownership and execution

[native-pet-emotions.js](../../../web/petz/native-pet-emotions.js) implements manager/token
construction, initialization, update, add/copy/delete/query/removal, dispatch and
diagnostics. The 30-slot allocation and embedded reference identities survive
initialization. Initialization sets the countdown to 40; expiry resets it to 20.
Token targets are the embedded references' live `.fieldc` values, not additional
raw-pointer fields. Diagnostics retain the original gate and all 31 output lines.

DispatchEmotions (Pet `+2fc`, `535420`) runs only when the pet is not in state
48 and at least 5 seconds have passed since `+3ecc`. It routes id 1 and 2 to
`+774`/`+778` (both `5355f0`, EmotionHappy/EmotionSad), 4 to `+77c`
(EmotionAnger `535640`), 5 to `+784` (EmotionCrave `535860`), 6 to `+780`
(EmotionFear `535900`), 8 to `+788` (EmotionJealous `535f60`) and 10 to
`+78c` (EmotionShame `536170`). Ids 3, 7 and 9 do nothing. Pet, Cat, Dog and
all 32 breed tables resolve every one of these slots to the same EXE body (the
breed slots are imported thunks), and all of them are ported. No constructor
call in the EXE or in any shipped module creates id 1 or 2. The EXE creates
4, 5, 6, 8 and 10, and `Pig.dog` and `Jack O'Lantern.toy` create 4 and 6.

Emotion 8 (EmotionJealous) comes only from petting. StatePetting's first
frame, and a 1% roll on later frames, sends event 0x2b (Empty, petted pet) to
another suitable pet (`4d4adc`). EventPet's event-43 arm gives that pet
emotion 8 at 100 toward the petted pet. When the pet's `+760` relationship
value at out+8 is positive, it first rolls
`percentChance(MapTraitToRange(2, 25, 0))`. The body works like EmotionShame:
once, above 75, both targets lose their goals. On the fresh emotion (lifetime
100), with no goal 24 aimed at the petted pet, `GetSpriteRelationship`
(`+760(first, out, 0)`, `5751e0`) chooses goal 24 at 98 toward it, with `+28`
= `0x1f1 + (out+8 != 0)`, `+2c` = 1 and `+30` = `(out+0 == 0)`. AddEmotion
raises a repeated emotion back to 100, so a long petting session renews the
goal. Emotion 8 is reached in play in the Circus.

Token lifecycle destruction and parameterized/copy constructors remain
unported. The aggregate getter retains its unusual zero sentinel, distinct from
the target-specific query's -1 sentinel.

[pet-willingness.js](../../../web/petz/pet-willingness.js) reads the owning actor's live
EmotionManager when no explicit `getEmotion` world override is supplied.
IFeelOKAbout uses target identity in the first token reference and rejects
channels 2/4/6/8/10 only above 50. Tests cover 50 versus 51, retained reference
ownership, query logging and explicit override compatibility.

## Required live host bindings

The production shared world supplies all of these for the paths in
[Petting through the shared world](../pets/petting-and-cursor.md#petting-through-the-shared-world). The
saved-pet observation reaches them without petting-specific overrides. They
remain the contract for other hosts:

- `getPettingCartesianPose` must acquire the actual projected native frame from
  the actor's BallState and resource node. The immutable, unprojected prepared
  cache is not interchangeable with this frame. Tests include an actual warm
  native Cartesian cache, but do not claim the main actor is fully bootstrapped.
- `getPettingCursorManager` supplies global `0x663238`, including its `field124`
  command queue, initialized transition tables and counters. Recovered cursor
  operations still require singleton/held-object ownership, native sound
  storage and the platform frame service.
- Goal queries, attachment predicates, reward, interaction start, trait source
  updates, alignment and the newborn's `ILoveYouMom` call require their actual
  world services.
  The trait descriptor is destroyed even when a reached consumer fails.
- Goal generation, goal/plan registry dispatch, reached time/history allocation
  and reference services, the original scheduling cadence and persistent actor
  construction/ownership remain integration work. Missing reached services fail
  explicitly; they are not replaced with successful no-ops or prototype stats.

No temporary gameplay assets or replacement click-to-animation interaction are
introduced by this implementation.
