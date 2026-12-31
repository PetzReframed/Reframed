# A moving toy left the Test Pen close-up

[AI Asset Editor](../../asset-editor.md)

A magnified view without coordinates used the center of the room. A ball could roll out of the picture between a full-room capture and a close-up.

The [trial capture](../../../../../desktop/src/editor-trial.js) locates pixels that differ from the solid pen background in a small overview and crops the same game frame at its original resolution. A close-up includes all visible subjects. If the pen is empty, the overview stays visible. A fixed center still works for checking one part of the room.

The [workspace tests](../../../../../desktop/tests/editor-workspace.test.mjs) check automatic framing, a moving subject in a letterboxed room and fixed coordinates.
