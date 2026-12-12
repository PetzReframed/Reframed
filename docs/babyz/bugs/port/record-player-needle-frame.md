# The record player accepted text as a needle frame

The Family Room read a needle frame from the page and interpolated it directly
into an SVG link. Prepared frames use nonnegative integer indices. The
[record player](../../../../web/babyz/records.mjs) now checks that contract
and builds the fragment from a number. An invalid frame leaves the needle at
its last position until the next valid frame.

The [record player tests](../../../../tests/babyz/records.test.mjs) check
invalid frame values and continued playback.
