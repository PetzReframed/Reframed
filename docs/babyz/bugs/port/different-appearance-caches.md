# Different appearance records hid clothes and saved colors

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

An imported baby could arrive in default clothes and lose its individual colors in the room. An outfit change could also stay behind on download. The stock house ignored the wardrobe and the separate color record if the two saved appearance descriptions differed, even by a line ending.

The [reader](../../../../web/babyz/save-layout.mjs) locates the wardrobe after the second cache and checks the rest of the body before returning offsets. The [wardrobe](../../clothing.md#taking-an-outfit-with-a-saved-baby) still requires known garments. When the two descriptions disagree, the house uses neither one's text for appearance. A verified adoption code can still identify the form for [binary color changes](../../save-layout.md#saved-colors).

The [storage regression](../../../../tests/babyz/babyz-storage.test.mjs) changes one cache in a generated save with a dependent. It checks the live outfit and eyelids, changes clothes, downloads and restores them, and compares the cache, dependent and portrait bytes. [Drawing checks](../../../../tests/babyz/house-appearance.test.mjs) cover marked balls, inactive flags and paint groups. The [original instruction comparison](../../../../tests/babyz/test_installed_save_layout.py) checks the separate cache reads, clothing load and color application.
