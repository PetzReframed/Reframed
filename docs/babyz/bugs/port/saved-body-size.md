# An imported baby changed shape like the stock baby

An imported baby could look right at its usual weight but change shape incorrectly after meals or long walks. The stock house read the saved ball sizes yet used the stock adjustments for weight. This also changed where the hand could pick up the baby and how a new portrait looked.

`Linez::StreamOut` (`0x4ba42b`) writes a ball number and its two diameter changes in each `[Thin/Fat]` row. The original reader clears both adjustment tables before reading those rows. `XBallz::SetFatness` (`0x4889e9`) applies the signed change to the underlying diameter each time.

The [house reader](../../../../web/babyz/save-layout.mjs) takes one complete list from matching caches. The [live model](../../../../web/babyz/live-models.mjs) checks the targets before dressing the baby. It uses the same limit of 32 in either direction as for saved base size changes. The 25 stock rows range from −8 to +25. A missing or incompatible list leaves the stock adjustments in place. The saved appearance and original portrait stay intact.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs) cover dressed portraits and malformed or mismatched lists. The [live frame tests](../../../../tests/babyz/live-models.test.mjs) compare the drawn paths and pickup areas after repeated weight changes. The [stock comparison](../../../../tests/babyz/test_installed_adoption.py) checks each appearance's saved list and a portrait at maximum weight against the converted form. This comparison covers the port's two readings of the same data. It does not exercise the original game's renderer.
