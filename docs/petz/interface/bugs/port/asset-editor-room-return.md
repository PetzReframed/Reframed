# The room shifted sideways after closing the AI Asset Editor

[AI Asset Editor](../../asset-editor.md)

A change in lighting while the Test Pen was open could leave a blank strip on the left and a second fireplace in the Family Room. The [widescreen renderer](../../../../../web/petz/native-wide-room.js) tried to read the Family Room window from the temporary Playpen. The failed update switched the backdrop to classic size. Closing the editor restored the original draw ports and their 448-pixel offset.

The Test Pen now draws independently of the room's lighting and frame notifications. The [application](../../../../../web/petz/browser-native-application.js) waits for the [stage](../../../../../web/petz/browser-native-stage.js) to restore the room before applying a pending backdrop or falling back to classic size. The next room update checks the lighting again.

The [renderer test](../../../../../tests/petz/native-wide-room-stage.test.mjs) checks the backdrop and draw ports across a lighting change and a delayed fallback. The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) changes the clock in the Test Pen, waits for the new Family Room picture after closing the editor and uses the Case to travel.
