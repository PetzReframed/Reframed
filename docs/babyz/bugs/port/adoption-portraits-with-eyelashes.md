# An adoption portrait with eyelashes could stop the certificate opening

Choosing a baby with eyelashes could leave the [adoption certificate](../../storage.md#adoption-certificate) without a portrait. A twin adoption draws both babies before showing either picture, so one failed drawing could leave both missing.

The selected appearance supplied the upper lid and skin colors in the same field the renderer uses for lid closure and slant. Live play replaced that field with the moving lids before drawing. The still portrait tried to calculate the lash angle from missing values.

The [live model](../../../../web/babyz/live-models.mjs) keeps colors separate and gives each portrait its own resting lids. A blink in the room cannot affect the picture. [Generated eyes](../../../../tests/babyz/eyelashes.test.mjs) check the lash pixels on both portraits. The [stock comparison](../../../../tests/babyz/test_installed_adoption.py) draws a certificate portrait for each appearance.
