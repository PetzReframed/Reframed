# Case buttons overlap the skin frame

The upright Carrying Case used a 108-pixel toolbar over an opening about 85 pixels wide. On the folded Case, the pressed camera and arrow used different sprite bounds from their resting frames. This could leave a strip of the original blue face visible after changing the button color.

[Skin loading](../../../../../web/petz/native-case-skin-loading.js) measures the panel edges on both upright templates. The painted edges can differ by a pixel, so the medium and large Case share a grid that covers both faces. Only the expand or collapse arrow changes direction. [Case geometry](../../../../../web/petz/native-case-geometry.js) gives the controls and their hit targets the same positions in both button states. The folded Case uses its own horizontal opening.

[Case drawing](../../../../../web/petz/native-case-drawing.js) centers the camera and arrows inside the visible dividers. Adjacent buttons share a single border pixel. Pressing a toolbar button darkens its face while the icon or label stays in place.
