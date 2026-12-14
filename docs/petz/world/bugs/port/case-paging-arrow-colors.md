# Pet paging arrows stay blue on a custom Case background

Changing only the Case background left the pet list arrows light blue. The disabled arrow also used that blue when blending into the new background.

[The pet list](../../../../../web/petz/native-case-slots.js) uses the [toolbar colors](../../../../../web/petz/native-case-control-colors.js) when the player changes the text or background. The active arrow uses the toolbar ink. The disabled arrow blends that ink halfway into the button face. Resetting both choices restores the original blue arrows.
