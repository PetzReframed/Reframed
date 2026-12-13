# Custom Case colors obscure pet icons

Choosing black text turned the pet icons beside the names into black silhouettes. The Case used the selected text color to tint every foreground pixel. Pig and bunny sprites also carried their own blue background, which could turn into a solid block.

[Case drawing](../../../../../web/petz/native-case-drawing.js) keeps pet colors independent of the text color while applying the selected text color to names and toolbar symbols. The [button painter](../../../../../web/petz/native-case-control-colors.js) recognizes the skin background and the separate normal and pressed background colors of the [pig and bunny sprites](../../../../../web/petz/native-pig-bunny-icons.js).

The original cat and dog edges included pixels blended with the blue skin. Those pixels looked like stray dots on a light background. The [skin loader](../../../../../web/petz/native-case-skin-loading.js) checks each badge against the original frame. For matching frames the loader reads the original pet shape from the normal button. The painter fills that shape in solid pink or blue after the shared grid clears the old button edges. A skin with its own artwork keeps that artwork.
