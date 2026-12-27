# Drawing surfaces and the main backing port

[Documentation](../../README.md) | [Engine](README.md)

Ownership of the native surface lookup and the initialisation of the main backing port that every actor draws into.

## Native surface lookup ownership

`NativeSurfaceLookups` in [line-surface.js](../../../web/shared/line-surface.js) owns retained
circle and line fuzz tables for an explicit shared native context. Reuse that
owner across ports and actors; do not construct it again when reseeding its
random provider:

```js
const random = new NativeRandom(recordedSeed);
const surfaces = new NativeSurfaceLookups(() => random.next());
const plainPort = surfaces.forPort(false); // No circle-table initialization.
const ballPort = surfaces.forPort(true);   // First request: 58,695 raw draws.
const anotherBallPort = surfaces.forPort(true); // Same fur and lineFur objects.
random.reseed(recordedLaterSeed);          // Existing tables remain intact.
```

The explicit boolean models the lookup-preparation flag, not viewport bounds
or a complete draw-port allocation. `false` returns `fur: null`; it neither
initializes nor discards the context's circle table. Every descriptor exposes
the same lazy `lineFur` owner. Its existing rows survive reseeding; only new
nonzero-fuzz capacity consumes the current shared stream. Descriptors cannot
replace the owner's retained tables. Provider failures propagate, with no
partially constructed circle table published and no implicit RNG rewind.

Native evidence: draw-port setup tests its third argument at `0x464388` and
conditionally calls `0x464790`. That routine checks global byte `0x66561c`,
calls the circle-table generator at `0x4647a2` only while the flag is clear,
and sets the flag after generation returns. It then prepares eight per-port
stride-specific tables at port `+0x2c`; this is distinct from regenerating
the global random rows. The adapter retains row geometry, not native
stride-packed memory. Checksum-pinned tests cover the flag branch, global
guard and table setup.

Saved-pet previews with a variation seed build both lookups from the game's
random number generator at that seed. Previews without a seed reuse the
page's lookups. Neither reconstructs the original session's startup time
or the sequence of earlier draws. The texture inspector retains its existing
page-persistent caches and batched browser samples. Tests verify zero draws
for unflagged preparation, exactly 58,695 on first flagged preparation,
identity retention across ports/reseeding, lazy line growth using the reseeded
stream, input validation and explicit retry after provider failure.

This establishes lookup lifetime, **not full startup order**. The main-port
startup path is traced below, but earlier ports, all intervening random
consumers, live seed values and later reseed scheduling remain unresolved.
Circle fuzz is not assumed to consume the first samples immediately after
timer seeding.

## Native main backing-port initialization

The startup wrapper at `0x4f1e90` calls `InitMath` at `0x4f1ee2`, constructs
the port manager at `0x4f1f3b`, then calls its setup routine `0x48dd40` at
`0x4f1f72`. The second setup argument is always one; the first is conditional
on application byte `+0x2a`. This distinguishes two ports:

- The optional port at manager `+8` passes **zero** as the circle-lookup flag
  at `0x48de35`.
- The backing port at manager `+0xc` is requested by the second argument.
  Its setup at `0x48debf` passes **one** as the circle-lookup flag and
  explicitly selects **24 bits per pixel**.

The backing rectangle is expanded on all four sides before allocation
(`0x48de50..0x48de7e`). Its margin is **128 pixels**, not a ball radius or a
Canvas display-space padding guess: the supplied executable's dword at
`0x5ab488` is 128, and registered initializer `0x48da90` rounds it up to a
multiple of four before storing it at `0x668e20`. The initializer pointer is
at `0x6395b8`.

Drawing setup at `0x48e350` calls virtual slot `+0x20` with that margin for
both axes. The verified draw-port method, `0x469840`, writes those arguments
to port `+0xc` and `+0x10`. Circle admission uses the negative origin for its
minimum edges and port width/height minus that origin for its maximum edges.
For a **640 by 480** source rectangle, this yields:

```text
backing dimensions: 896 by 736
logical draw origin in backing storage: (128, 128)
logical admission bounds: left=-128, top=-128, right=768, bottom=608
visible window bounds:    left=0,    top=0,    right=640, bottom=480
```

These bounds are deliberately different. A radius-six root centered at
`(-122, 240)` fits the backing port exactly and can dispatch its whiskers,
despite being outside the visible window. Moving it one pixel farther left
rejects the whole root. Substituting visible-window bounds would reject both
and could skip a required twitch sample, changing the shared random stream.
This is native admission, not evidence that the offscreen pixels are
presented in the window.

Checksum-pinned tests cover the startup call/argument chain, padding,
24-bit setup and origin setter. A prepared-body regression exercises exact
admission and one-pixel rejection at all four padded edges, verifies four
required captured twitch samples versus none under premature visible-window
culling, and checks reverse replay. Existing explicit viewport APIs already
represent these bounds; no new preview control or inferred actor-to-window
translation is added.

This does **not** establish that this is the first flagged port in the entire
process or that no random consumer runs between timer seeding and table
creation. Native port allocation/presentation, live screen placement and the
complete shared RNG schedule remain open.
