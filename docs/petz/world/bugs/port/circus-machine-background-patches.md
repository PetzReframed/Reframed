# Circus machine background patches

The balloon machine in the widescreen restored Circus displayed rectangular
pieces of the old tent and floor. Its pump handle and two dial filmstrips carry
opaque background pixels that no longer match the complete room painting.

An authored [foreground matte](../../../../../resources/shared/widescreen/wide-p4-circus-fixtures.jxl)
isolates each of the five frames of those three controls. The
[fixture compositor](../../../../../web/petz/native-wide-circus-fixtures.js)
keeps the native palette colours, coordinates, frame order and original
transparent pixels. It applies the matte once per frame and caches the result.
Both lighting variants load the matte together with the backdrop. Classic
mode, the stock Circus, the band and the machine body keep their original art.

The matte was created with the built-in image tool from a decoded native frame
atlas. Integration normalizes its size and fills enclosed gauge markings so
the original dial faces remain opaque. The decoded JPEG XL matte was inspected
over the current day and night paintings in all five animation states, with
full-room and native-resolution views.

[Fixture regressions](../../../../../tests/petz/native-wide-circus-fixtures.test.mjs)
cover native pixel preservation, caching, room installation, control selection
and returning to Classic mode. [Browser room-loading tests](../../../../../tests/petz/browser-wide-room.test.mjs)
check that installation waits for the matte. These component checks and image
composites do not establish browser gameplay acceptance.
