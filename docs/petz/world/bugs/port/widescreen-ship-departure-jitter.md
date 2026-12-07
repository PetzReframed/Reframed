# The widescreen ship jittered while leaving South Seas

The restored South Seas ship's stern jumped right between frames while the ship sailed left across the extended room.

The native departure animation widens the ship's silhouette as its bow moves left. The widescreen placement interpolated the entire frame position, including that native motion. Advancing to the next bitmap then applied the changing silhouette after its movement had already been interpolated.

[Ship placement](../../../../../web/petz/native-south-seas-props.js) now interpolates only the additional widescreen offset. Native movement remains in the frame sequence. Frame sizes, the dock, cropped edge frames and Classic playback remain unchanged.

The [focused motion checks](../../../../../tests/petz/native-restored-south-seas-ship.test.mjs) use consecutive original departure rectangles and verify that neither bow nor stern reverses direction. They also cover repeat voyages, room-size changes and native frame order. These checks do not establish browser visual acceptance.
