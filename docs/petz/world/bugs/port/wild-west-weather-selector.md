# Wild West weather selector rejected sandstorms

The Wild West weather selector could report no supported effects even though
the room supports port sandstorms.

## Cause and correction

Native room entry allocates a precipitation controller only when rain or snow
is enabled for that room. The restored Wild West has neither precipitation flag.
The weather selector returned before checking sandstorm support when that
controller was absent.

The [weather selector](../../../../../web/petz/browser-cheat-room-weather.js)
checks port weather independently of the native controller. Selecting Sandstorm
or Clear updates the saved room policy without allocating precipitation objects.
When a controller exists, changing the weather still stops its active rain or snow.

## Verification

The [weather tests](../../../../../tests/petz/browser-cheat-room-weather.test.mjs)
reproduce the missing controller and check the visible choices, storm start and
stop, persistence, global Weather Effects switch and isolation from other rooms.
The regression failed before the correction and passes with it. Browser gameplay
acceptance remains separate from these component checks.
