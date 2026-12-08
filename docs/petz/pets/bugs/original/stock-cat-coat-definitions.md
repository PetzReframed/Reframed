# Stock cat coats use inconsistent texture and inheritance definitions

Some original cat breeds have coat definitions that disagree with their visible
markings or inheritance roles. These defects are in the breed LNZ resources,
rather than their texture bitmap pixels.

## Evidence

The original `DL` and `EM` LNZ resources give the chin an outline thickness of
two while adjacent muzzle outlines use one. `EM` declares its spotted texture
as opaque mode zero over base color 115. `HB` uses base color and texture mode
105, and `SF` declares its patterned texture as opaque mode zero. These values
prevent the intended base coat from showing through the markings.

The original `JB` body paint uses texture `-1` and the default enabled projection
flag. `SF` lists additions 92 and 93 as fur-only pattern balls even though they
belong to its head structure. `EM` comments out its ruff's fur-pattern declaration.
The original `DL` fur groups do not separate the pale paws/face and dark ears/tail
into the corrected independent coat regions.

## Correction

The [stock appearance corrections](../../breed-appearance.md) adjust only the
verified original adult LNZ resources. They preserve native breed code, behavior,
body proportions, kitten definitions and imported source bytes. Saved pets and custom
breeds retain their own definitions.

[The focused regression checks](../../../../../tests/petz/native-stock-cat-appearance.test.mjs)
exercise the resulting native section data and resource-read ownership. Visual
gameplay and offspring appearance acceptance remain separate checks.
