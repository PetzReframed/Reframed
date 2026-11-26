# A failed dance frame load raised an error instead of failing quietly

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When a dog's Music Box dance frames failed to load, the port raised a JavaScript error where the original fails quietly, because destroying the half-built frame node sent the cloned toy library to the wrong destructor. This page gives the failure and its cause.

- Before the fix the port did not fail quietly, as the original does: it
  raised a JavaScript error. Destroying the half-built frame node sent the
  cloned toy library (`+10`) to the XMemory destructor.
  `native-breed-frame-loading.js` deletes `+10` as a library
  (`452c87..452c94`), as XMemory deletion does its `+1c`.
