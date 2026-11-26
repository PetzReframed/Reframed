# A press over the game was dropped during a save

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

While the game wrote durably (a pet going back into the Case, File > Save Petz, the periodic autosave), a press over the game was dropped. This page gives the failure; the input the save boundary keeps, and its tests, are described in [Adoption workflow](../../../pets/adoption.md#adoption-workflow).

Port bug, fixed: a press over the game
was dropped during every such write (a pet going back into the Case, File →
Save Petz, the periodic autosave; about 27 ms in one worker measurement). See
[input during a save](../../../testing/mobile-layout.md#input-during-a-save).
