# A baby could set off with both eyes shut

When a baby closed both eyes and then went to greet a playmate, the eyes could stay shut through the approach. The playback kept the last requested expression but could not tell where the lids had actually reached.

[The live model](../../../../web/babyz/live-models.mjs) now reports whether both eyes are fully closed. When an awake baby starts to move, [the playback](../../../../web/babyz/entry-playback.mjs) can ask for the original reset. The lids move toward the new expression at their usual rate.

The [movement check](../../../../tests/babyz/idle-goal.test.mjs) starts an approach with and without closed eyes. The [drawing check](../../../../tests/babyz/live-models.test.mjs) changes just one lid and checks the response before and after its first step. The [installed check](../../../../tests/babyz/test_installed_eyelids.py) verifies the branches and the reset call in state 27.
