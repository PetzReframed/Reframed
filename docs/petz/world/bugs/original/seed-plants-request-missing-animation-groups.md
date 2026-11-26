# Seed plants request animation groups missing from the original artwork

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original seed plants request animation groups that their artwork does not contain: for the two youngest stages of variety A and, at maturity, for Carnation, Violet and Carrot. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified for the bytes.* The `Planted` group table (`646adc`) gives the
first flower variety's stages 4 and 5 the names `PlantedDE` and `PlantedDF`
instead of `PlantedAE`/`PlantedAF`. Neither group exists in the Daisy or
Tulip filmstrip, so a pet bumping a just-sprouted plant of that variety
(`SetUsed`) asks for a picture that is not there. Reframed corrects those two
names to the existing groups. Carnation, Violet and Carrot also request missing
mature Bloom groups in the original game; their existing mature Planted stills
are used in Reframed.

The original planted-animation table at `0x646adc` names variety A's two youngest
stages `PlantedDE` and `PlantedDF`. All six original seed modules instead contain
`PlantedAE` and `PlantedAF`. The live-plant `SetUsed` method (`0x4a2360`) therefore
requests a nonexistent resting group after the interaction animation.

The shared growth table at `0x646a94` requests `BloomAA`, `BloomBA` and `BloomCA`
at maturity. Carnation and Violet contain none of those groups. Carrot also
lacks `BloomAA`; its original property method fixes the variety to A and its
Host update inherits the same `0x4a1f90` growth method. These failed lookups skip
the requested animation transition even though the plant reaches full growth.

[Seed animation selection](../../../../../web/petz/native-sprite-seed.js)
uses the existing `PlantedAE`/`PlantedAF` groups for the two young stages. At
maturity, Carnation, Violet and Carrot explicitly select their existing
`PlantedxA` stills. Other modules and growth stages retain the original groups.
This uses original artwork: Tulip's original Bloom and corresponding mature
Planted frames have identical origins, dimensions and every decoded pixel.
The affected modules' mature Planted groups are single-frame stills; their
Used groups are interaction animations and are not substituted for maturity.

[Original-source and artwork checks](../../../../../tests/petz/test_native_seed_animation_fixes.py)
pin both original tables, missing and available groups, Carrot's growth import
and forced variety, and the decoded-pixel comparison.
[Runtime regressions](../../../../../tests/petz/native-flower-seed-variants.test.mjs)
cover all three Carnation/Violet varieties, Carrot's reachable variety A and
unchanged Daisy/Tulip/Rose selection; garden tests cover both corrected young
stages. Original-resource cat and dog sessions restore each added flower to
stage one, advance its native timer to full bloom, then complete ordinary
updates and cleanup. These selected restoration/growth components are separate
from natural browser planting acceptance; see [testing](../../../testing/toy-families.md#flower-seed-variants-and-original-animation-fixes).

The changes affect animation selection only. Plant growth, watering, eating,
random draws and `.pet`, `.dog`, `.cat` formats remain unchanged. Original
installation files are not edited.
