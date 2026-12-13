# Custom Case colors obscure pet icons

Choosing black text turned the pet icons beside the names into black silhouettes. The Case used the selected text color to tint every foreground pixel. Pig and bunny sprites also carried their own blue background, which could turn into a solid block.

[Case drawing](../../../../../web/petz/native-case-drawing.js) keeps the original pet artwork while applying the selected text color to names and toolbar symbols. The [button painter](../../../../../web/petz/native-case-control-colors.js) recognizes the skin background and the separate normal and pressed background colors of the [pig and bunny sprites](../../../../../web/petz/native-pig-bunny-icons.js).
