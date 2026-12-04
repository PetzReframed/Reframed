# Turning on a Petz 4 Kitchen tap drew a second handle

The Kitchen backdrop shows both taps in their closed positions. When a tap opens, its sprite covers the handle on the backdrop. Selecting the first pouring frame moved the sink sprite's bounds 89 pixels right and 20 down. The port added that offset to the handle's position, so the turned handle appeared beside the original and its click target moved with it.

Both tap positions now use the current frame to translate from the film's coordinates to the room. Opening a kitchen window changes which handle image is drawn at that position. Each window also tests the sink’s handle bounds before responding to a click. This lets you turn a tap on or off while the window behind it stays open or closed.
