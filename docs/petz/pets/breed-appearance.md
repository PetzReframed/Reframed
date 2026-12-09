# Stock breed appearance

Stock breeds keep their original body proportions, sounds and behavior. The port corrects
coat definitions for Desert Lynx, Egyptian Mau, Honey Bear, Japanese Bobtail and
Scottish Fold when loading their verified original resources.

The corrections affect new stock appearances and inherited coat data produced
from them. Existing pets retain their saved appearance. Custom breed modules and
edited LNZ resources are not replaced, even when they use a stock breed's name.

## Coat corrections

| Breed | Appearance behavior |
| --- | --- |
| Desert Lynx | A one-pixel chin outline, six coordinated coat choices, larger irises, and separate body, pale paw/face and dark ear/tail inheritance groups. |
| Egyptian Mau | A one-pixel chin outline, larger irises, a pale base under the spotted texture, textured dark tail tips, and inheritable ruff markings. |
| Honey Bear | The patterned texture exposes the brown base coat. Ear additions use the matching colors. |
| Japanese Bobtail | Body paint uses the fur texture and does not project through the body. |
| Scottish Fold | The coat texture exposes its base color. Structural head additions are excluded from fur-only inheritance. |

Desert Lynx's color override and texture mode share the native named random
selector `a`. Each seed therefore pairs the base color with the same coat
texture choice. Body and leg proportions retain their original random sequence.

## Sources and verification limits

The comparison reference is the *Catz 5 Breeds for Catz 4* distribution, whose
description attributes its LNZ fixes to Reverie fixed unibreeds. The five breed
files contain the same texture bitmap pixels and palettes as the original game.
Their appearance differences are LNZ values, not replacement artwork. The port
implements those appearance rules without adopting their native executable
code or personality modifications.

The reference's Desert Lynx color and texture sections choose independently
from different-sized lists. The port instead uses one six-way selection so
those values remain consistent. The distribution also describes an older
Desert Lynx crash, but the available files do not identify its cause. This
comparison does not establish a fix for that unspecified crash.

[The correction module](../../../web/petz/native-stock-cat-appearance.js) accepts
only pinned stock module and LNZ hashes. The
[resource provider](../../../web/petz/native-texture-resources.js) verifies the
original resources before supplying corrected runtime read buffers. Original
assets remain byte-exact, and each resource lease receives its own copy.

[Focused checks](../../../tests/petz/native-stock-cat-appearance.test.mjs) cover
the native section parser's six coat choices, color and texture declarations,
unchanged anatomy and behavior sections, custom-resource exclusion and resource
lease ownership. They do not establish in-game visual or breeding acceptance.

## Bugs

- [Stock cat coats use inconsistent texture and inheritance definitions](bugs/original/stock-cat-coat-definitions.md)
