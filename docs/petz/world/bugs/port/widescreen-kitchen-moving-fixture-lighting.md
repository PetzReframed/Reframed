# Daytime patches around the nighttime Kitchen taps

The restored widescreen Kitchen used a night background, but its moving tap
handles, water and open windows still drew with daytime sprite colors. Opaque
background pixels carried by those sprites exposed bright sill rectangles and
daylight foliage against the night room.

The [wide-room fixture lighting](../../../../../web/petz/native-wide-room.js)
now includes the restored Kitchen's sink and window actors when the installed
background is the night variant. It uses the existing fixture-lighting path to
match stationary pixels to the installed background and shade moving material.
The [direct knob draw](../../../../../web/petz/native-kitchen-prop-phases.js)
uses the same hook as the water and window draws. Original frame positions,
daytime drawing, Classic mode and faucet behavior are unchanged.

The [focused regression](../../../../../tests/petz/native-wide-room-kitchen-lighting.test.mjs)
reproduces the missing lighting route, then verifies native knob blitting,
water shading, transparent pixels, the window hook and day/Classic behavior.
The faucet and sink-input checks cover manual pouring, leaking controls and
tap positions. Native renders of the converted animation frames were inspected
in both lighting states, including the open-window knob variants. Browser
gameplay verification remains pending.
