# Original Petz 5 bug fixes

[Documentation](README.md) | [Completion plan](completion-plan.md) | [Testing](testing.md)

This record covers implemented corrections to confirmed defects in the original
Petz 5 game. Each entry includes:

- The original bug, its trigger and supporting evidence.
- The changed behavior and why it corrects the bug.
- The affected code and regression tests.
- Any effect on gameplay or original `.pet`, `.dog` and `.cat` compatibility.

## Automatic nesting and put-to-bed searches use an empty candidate list

The original `nesting` and `putToBed` filters reject automatic nest acquisition
even when a qualifying scene object exists. This occurs in search mode 3 when the pet has an
attached partner, the shell permits the behavior, and the first target is absent.
An explicitly supplied qualifying nest follows a separate path.

In the original executable, `0x543f20..0x5443fc` constructs the predicate
`adjective 0 == 6`, `adjective 23 >= 75`, `adjective 8 >= 75`, then allocates an
empty candidate vector. At `0x544191..0x5441a0`, it passes that vector directly to
Pet virtual `+0x8e0` without populating it. The selector at
`0x57d8b0..0x57d916` returns null for a zero count, and the filter rejects the
result. Full-body binary checks and a regression of that empty-vector call
establish the failure; no inference about rendered animation is required.
The `putToBed` filter at `0x547450..0x547963` repeats the omission: its call at
`0x5476f5..0x547704` passes an empty vector to the same selector.

[The nesting filter](../web/native-goal-nesting-filter.js) and
[put-to-bed filter](../web/native-goal-put-to-bed-filter.js) fill the candidate
vector with the existing native scene query before calling
[the original selector](../web/native-pet-nesting-target.js). It uses the
original predicate and recursive scene traversal, consistent with other native
scene-target searches. The selector retains its ordered ownership and target
eligibility checks. Reference ownership, partner lookup, priority and the
physiology gate retain their original behavior. Put-to-bed selection also retains
its infant-partner requirement, priority 98 and weight 100.

[Filter regressions](../tests/native-goal-nesting-filter.test.mjs) exercise the
original empty-list failure and corrected acquisition using actual shared-heap
scene traversal, predicate evaluation and selection. They also cover unsuitable
and unavailable objects, an empty scene, explicit targets and exception cleanup.
[Selector regressions](../tests/native-pet-nesting-target.test.mjs) check ordered
rejection and live vector changes. Original evidence is pinned in the
[filter](../tests/test_native_goal_nesting_filter.py) and
[selector](../tests/test_native_pet_nesting_target.py) source tests.
[Put-to-bed regressions](../tests/native-goal-put-to-bed-filter.test.mjs) cover the
same original failure and repaired scene query, together with partner identity,
infant eligibility, supplied references and cleanup. Its
[full-body source check](../tests/test_native_goal_put_to_bed_filter.py) pins the
original filter and descriptor.

The corrections enable eligible automatic nesting and put-to-bed requests.
Complete action execution remains an integration dependency. No `.pet`, `.dog` or `.cat`
layout changes are involved.

## Empty SurfaceMap construction leaks its temporary buffers

The original dimensions-based SurfaceMap constructor `0x4eaee0..0x4eafed`
allocates a zero-filled buffer for each missing pixel or horizon input. It then
calls `0x4eb230`, which copies those inputs into three separately owned buffers.
The constructor returns immediately after that call and loses the temporary
allocation addresses. Destroying the map releases its copies but cannot recover
the lost inputs. Creating the Editor's 96-by-128 map with all three inputs absent
therefore leaks 13,312 bytes each time.

[SurfaceMap construction](../web/native-surface-map-allocation.js) releases
only its privately allocated inputs after the setter completes successfully.
Supplied buffers remain owned by the caller. Allocation order, dimensions,
copied pixels and horizon values retain their original behavior.

[Regression tests](../tests/native-surface-map-allocation.test.mjs) cover every
combination of supplied and missing inputs and twenty Editor-size construction
and destruction cycles with zero remaining allocations. The
[original source check](../tests/test_native_editor_custom_scene.py) pins both
complete bodies, the six allocation calls and the constructor's immediate return
after copying. The correction changes resource ownership only; gameplay data
and `.pet`, `.dog` and `.cat` formats are unchanged.

## Sprite compression reads beyond the last source pixel

The original XSprite encoder at `0x43b420..0x43b67f` reads the next pixel before
checking whether the current run has consumed the frame or reached its row
boundary. The opaque path reads at `0x43b4c2` before its remaining-count check at
`0x43b4e4`; the transparent path repeats this ordering at `0x43b563` and
`0x43b57f`. A frame ending at the last pixel of an exactly sized DIB therefore
reads one DWORD beyond its pixel allocation. That value is discarded when the
subsequent boundary check ends the run.

[Sprite pixel encoding](../web/native-sprite-pixel-encoding.js) checks the run,
remaining-pixel and row bounds before reading the next pixel. This removes the
invalid read without supplying a padding pixel or changing the encoded bytes.
Alpha classification, black transparency, 128-pixel run limits, row boundaries
and payload ownership retain their original behavior.

[Encoding regressions](../tests/native-sprite-pixel-encoding.test.mjs) cover an
exactly sized one-pixel DIB, mixed transparent and opaque runs, row limits,
existing-payload append and allocation failure. [Original executable
evidence](../tests/test_native_sprite_pixel_encoding.py) pins the complete
encoder and both offending instruction sequences. The correction does not
change `.pet`, `.dog` or `.cat` formats.

## Bitmap fills use pixel width as bit depth

The original generic surface fill at `0x450820` divides its byte stride by the
clipped rectangle width at `0x45096a..0x450977`, then compares that result with
8 and 24. A full-width 24-bit bitmap produces 3 and receives no fill; narrower
rectangles can select an unrelated branch. Its horizontal offset calculation
at `0x450914..0x45091a` also adds pixel coordinates directly to a byte offset.

[PictureFrame bitmap rendering](../web/native-picture-frame-bitmap.js) obtains
the actual surface bit depth and converts the horizontal coordinate to bytes.
Palette-index remapping and clipping are retained. [Pixel regressions](../tests/native-picture-frame-bitmap.test.mjs)
verify full and clipped 24-bit fills, including untouched margins. The
[original source evidence](../tests/test_native_picture_frame_bitmap.py) pins
the offending instructions and the complete fill body.

## Scaled bitmap rows disagree with their allocated stride

The original DIB allocator `0x43a180` allocates packed rows using
`width * height * bits / 8`. The scaler `0x436820` instead rounds the destination
row width to four bytes at `0x436a25..0x436a48`. For a 50-pixel-wide 24-bit
bitmap, the allocated stride is 150 bytes but scaled rows advance by 152 bytes,
shifting later rows and potentially writing outside the intended image.

[PictureFrame bitmap rendering](../web/native-picture-frame-bitmap.js) advances
rows using the actual destination stride captured through its surface virtual.
[Regressions](../tests/native-picture-frame-bitmap.test.mjs) verify non-aligned
bitmap widths, untouched margins, source restoration and every scaled pixel
from the original `PICTURE` BMP resource. [Source evidence](../tests/test_native_picture_frame_bitmap.py)
pins the original allocator, scaler and conflicting stride calculation. These
rendering corrections do not alter `.pet`, `.dog` or `.cat` formats.
