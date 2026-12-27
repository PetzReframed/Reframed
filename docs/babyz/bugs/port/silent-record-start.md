# Babies could react to a song that never started

Dropping a record used to send the music event before the browser had started the track. If the browser blocked playback, that event could still clear a baby's goals and start a dance.

[The Record Player](../../../../web/babyz/records.mjs) starts loading a track on the player's gesture. It moves the needle and sends the first music event when the track begins playing. An imported score signals readiness after its audio context resumes. Removing the record or leaving the room cancels a pending start.

[Record tests](../../../../tests/babyz/records.test.mjs) cover an initial refusal and retry, buffering, a disc swap and leaving before playback begins.
