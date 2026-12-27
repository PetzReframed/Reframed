# Custom 3D toys based on shared starter templates lost their model

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Custom toys built on the Bone, Milk Bottle, Stick or Tug Toy templates appeared
with their custom icon in the Case, but spawned with the stock 3D model in a
room.

- The stock `.toy` modules for Bone, Milk Bottle, Stick and Tug Toy do not
  contain an `LNZ` resource. Their base definitions (`BONE`, `MILK`, `STIC`,
  `TUGS`) live in `Petz 5 Rez.dll`, which the engine searches after the toy's
  own module. The [resource registry](../../../../web/petz/native-texture-resources.js)
  now includes the matching shared `LNZ` from `Petz 5 Rez.dll` when checking
  those templates, installs a validated `LNZ` override on the custom or
  replaced toy module, and isolates Test Pen trial maps from installed copies.
- The [item reader](../../../../web/petz/browser-item-file.js) previously
  rejected remodeled toy `LNZ` files that used `[Lnz Version]`,
  `[Draw Linez Before Ballz]`, `[Omissions]`, `[Move]`, `[Paint Ballz]`,
  added `[Texture List]` entries, thin right outlines (`-2`), non-zero added
  ball body areas (`0..20`), or 12-column `[Linez]` rows. Remodeled toy
  validation now accepts these within the native loader's storage bounds while
  still rejecting blank lines inside sections, octal leading zeros, unknown
  sections, variation directives and out-of-range indices.

[Item reader tests](../../../../tests/petz/browser-item-file.test.mjs) cover
remodeled 3D toy `LNZ` validation and rejections.
[Catalog tests](../../../../tests/petz/native-custom-items.test.mjs) check
shared-Rez `LNZ` discovery, standalone clones, replacements, Test Pen trials
and rollback.
