# Test Pen previews included installed files

A stock toy or a garment on a trial pet could use locally installed artwork.
A missing texture could also resolve to a loose file in the game. A connected
client could then see the artwork in a Test Pen frame.

The [trial](../../../../../web/petz/browser-asset-trial.js) starts with stock
item resources and applies the selected drafts over them. During the trial,
[texture loading](../../../../../web/petz/native-texture-loading.js) searches
the game library and explicitly staged textures. Closing the trial restores
ordinary file lookup.
