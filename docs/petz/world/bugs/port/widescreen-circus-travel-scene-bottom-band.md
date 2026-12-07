# A band below the old frame in the widescreen Gypsy Circus travel scene

In the widescreen Gypsy Circus travel scene a band ran along the bottom edge of the
original room rectangle. Below that edge the gate posts, the booth and the tents were
darker, and the canvas of the booth and the tents changed its colours and grain down to
its base. This page gives the cause, the fix and its checks.

The earlier artwork continued the picture downwards from the original's last row, which
is darker than the rows above it. Its four rows below the old edge had a mean brightness
of 59.7 against 66.5 in the rows just above the edge. The canvas below the edge was not
the original's canvas. On a blue stripe of a tent its mean colour was (56, 53, 84)
against (61, 44, 93) above the edge, greyer and less blue. A red stripe of the booth had
a brightness of 53.6 against 62.4.

The [widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-circustrn.jxl)
is one complete painting of the gate, booth, tent and ground. Their surfaces continue
across the old bottom boundary without joining copied native strips to a separate
extension. The compositor uses the prepared center as well as the added sides and
foreground. Classic keeps the original bitmap.

The [frame-outline page](widescreen-circus-travel-scene-frame-outline.md) describes
the complete-image composition and its artwork and component checks. Inspection
covers the tent and booth down to their ground contact, including the former bottom
boundary and both bottom corners. Those checks do not establish browser gameplay
acceptance.
