# LnZ texture fixup reads past the loaded texture list

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original `LnZ::FixTextures` (`0x46e5e0`) indexes the texture pointer array directly for any nonnegative ball or paint texture index without checking a null array pointer or the vector count. Loading a pet whose appearance names a texture slot at or above its `[Texture List]` count reads past the loaded list in the original executable and stopped the port when the pet was brought out. This page gives the evidence in the original program, the port's correction and the checks that verify it.

## The defect

`LnZ::FixTextures` (`0x46e5e0..0x46e6c6`) runs after `[Ballz Info]` (`0x471609`), after `[Color Info Override]` (`0x4718f9`) and inside the added-ball copier `0x472880` (`0x47290d`), which `LnZ::Load` (`0x470570`) calls after `[Paint Ballz]`. Its job is to clear any nonnegative per-ball texture (`field8dc[ball].field0`) or paintball texture (`paint.field34`) whose `[Texture List]` entry did not load, setting that index to `-1` so later `Ballz` texture loading (`0x454120`) and paint drawing (`0x458b70`) treat the ball or marking as untextured.

At `0x46e608` (and the matching paint loop at `0x46e69d`), the routine loads the texture vector's raw data pointer from `+0x8cc` and compares `[edi + ecx * 4]` against `0`, without testing whether `+0x8cc` is null or whether `ecx` is below the vector's logical count at `+0x8d0`:

- When `[Texture List]` is absent or empty (`+0x8cc` null or zero-capacity), any nonnegative texture index reads through a null or empty pointer.
- When `[Texture List]` has fewer entries than the index names, `0x46e5e0` reads uninitialized vector capacity or heap bytes past the allocation. If that word happens to be zero, the index is cleared to `-1`. If it is nonzero, the out-of-bounds index survives into `Ballz::_LoadTextures` (`0x454120`), which dereferences that word as a texture pointer.

Two paths produce such definitions in `.pet`, `.cat` and `.dog` files:

- Hexed and hand-edited pet or breed definitions often copy `[Add Ball]`, `[Ballz Info]`, `[Color Info Override]` or `[Paint Ballz]` rows from a five-texture breed (such as Alley Cat, Orange Shorthair or Poodle, indices `0..4`) into a definition with four or fewer `[Texture List]` rows, or omit `[Texture List]` altogether.
- `LnZ::Write` (`0x46f580`, [native-lnz-materialized-writing.js](../../../../../web/petz/native-lnz-materialized-writing.js)) skips null entries when serializing `[Texture List]` without renumbering ball or paint texture indices, and `0x46e5e0` clears `field8dc[ball].field0` without rewriting the raw `[Add Ball]` table at `+0x15110` that `0x46f580` writes back out. If a pet initially loads with five `[Texture List]` entries where one fails to load, its saved `.pet` text holds four `[Texture List]` rows while an added ball still carries index `4`.

In the port's bounded runtime, [native-lnz-added-balls.js](../../../../../web/petz/native-lnz-added-balls.js) checked the texture index against the allocated slot array and threw `Native LnZ added balls require texture pointers[4] backing.` when bringing such a saved pet out of the Case.

## The fix

`fixTextures` in [native-lnz-added-balls.js](../../../../../web/petz/native-lnz-added-balls.js) now treats a nonnegative ball or paint texture index as missing whenever the texture vector's data pointer is null, the index is at or above the vector's logical count (`field8cc.field4`), the index reaches the end of the allocated slot array, or the slot holds a null pointer. Missing and out-of-range indices clear to `-1` without reading unused vector capacity or past the allocation, so the ball or paint marking draws in its flat colour as an unloaded texture does. See [Pet construction and start-up](../../pet-construction.md).

The saved `.pet`, `.dog` and `.cat` bytes are not altered. Existing valid texture indices within `[0, field8cc.field4)` keep their loaded texture bindings.

## Checks

- [native-lnz-added-balls.test.mjs](../../../../../tests/petz/native-lnz-added-balls.test.mjs): clears added-ball and shared-heap paint texture indices when `field8cc.field0` is null, when the index reaches `field8cc.field4` inside unused capacity, and when index `4` exceeds a four-slot shared-heap vector.
- [native-lnz-ball-info.test.mjs](../../../../../tests/petz/native-lnz-ball-info.test.mjs): clears an out-of-range `[Ballz Info]` texture column to `-1` while keeping the parsed colour columns.
- [native-lnz-loading.test.mjs](../../../../../tests/petz/native-lnz-loading.test.mjs): loads a definition with a four-slot shared-heap `[Texture List]` and index `4` in `[Ballz Info]`, `[Add Ball]` and `[Paint Ballz]`, clearing each out-of-range reference to `-1` while retaining valid slots `0..3` and publishing `field4`.
- [test_native_lnz_added_balls.py](../../../../../tests/petz/test_native_lnz_added_balls.py): pins the `0x46e5e0..0x46e6c6` body digest and the unchecked `[edi + ecx * 4]` slot comparison at `0x46e608`.

Verification limits: the saved pet that triggered the stop was not inspected, so whether its index `4` came from hand-edited LnZ text or from an earlier save with an omitted missing texture is not confirmed. Browser gameplay with that specific `.pet` file was not run locally.
