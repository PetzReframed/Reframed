# Case buttons overlap the custom skin frame

The upright Carrying Case drew a 108-pixel toolbar across the 85-pixel opening in custom skin bitmaps. The outer buttons and pet selectors covered the decorative frame on both sides.

[Skin loading](../../../../../web/petz/native-case-skin-loading.js) crops the padding around the toolbar icons for those skins. [Case geometry](../../../../../web/petz/native-case-geometry.js) uses those frame sizes for both drawing and clicks. The miniature horizontal Case uses its own original button frames.

The camera uses the skin’s original normal and pressed artwork. It is sharpened at native resolution before tinting. Both upright layouts reserve enough space for the complete camera and the smaller Go To label.
