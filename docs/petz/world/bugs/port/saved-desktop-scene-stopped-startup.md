# Saved Desktop scene stopped startup

Restoring Desktop as the last scene could stop initialization before the first
frame. Desktop is stored under the native name `Fullscreen` and uses the
`Area_Transitory` table at `5b7b10`.

Oberon's saved-scene selection invokes the selected Area's `+70` entry method.
The port sent this call to special-Area construction, which handled Desktop
initialization (`+94` and `+30`) but not entry. Ordinary scene travel already
used the implemented Desktop lifecycle.

[Oberon initialization](../../../../../web/petz/native-oberon-initialization.js)
now routes Desktop entry through the existing
[Area lifecycle](../../../../../web/petz/native-adoption-area-lifecycle.js).
The installed shell reaches Desktop's monitor viewport and native entry body
(`4b2250`) through
[Desktop Area](../../../../../web/petz/native-desktop-area.js).
When the desktop bridge is unavailable, saved Desktop selects the Family Room
instead. This leaves the saved option intact and does not remove Desktop from
the registered scenes.

The component regression in
[Desktop startup tests](../../../../../tests/petz/native-oberon-desktop-startup.test.mjs)
constructs and registers the actual special Area. It checks browser fallback,
the installed Desktop monitor-entry boundary, and the original native-error
fallback to the Family Room. It does not establish a complete desktop-window
startup or browser gameplay acceptance.

## Refreshing Desktop after entry

After the saved scene opened, [application startup](../../../../../web/petz/native-application-initialization.js)
still requested two missing Windows operations. The original enumerates
windows and waits 200 ms at `4b2190`, then copies the screen at `48df00`.
The installed game displays a transparent overlay. It uses the same
[stage refresh](../../../../../web/petz/native-desktop-area.js) as a restored
Desktop window, marking the backdrop and frame for redrawing while the
display is acquired. No other windows need to be captured.

The [startup tests](../../../../../tests/petz/native-application-initialization.test.mjs)
set Desktop mode during world initialization and follow the asynchronous
startup through readiness. They check both redraw flags, display release,
stack cleanup and the call order when explicit operations are supplied.
