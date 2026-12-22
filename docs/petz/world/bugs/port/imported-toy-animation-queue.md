# Long toy animations could stop playback

A toy could import successfully and then stop the game when a sequence
needed more than 256 frames. A second sequence could reach the same
limit if earlier frames were still waiting to play.

[Filmstrip playback](../../../../../web/petz/native-filmstrip-playback.js)
keeps the original allocation for ordinary sequences. When more room
is needed it copies unread frames into a larger allocation and frees
the old one. The queue holds at most 4,096 frames, the total frame
budget for an [imported filmstrip](../../../../../web/petz/browser-item-sprites.js).
If another complete sequence would exceed that budget, the existing
queue continues without adding it.

[Playback tests](../../../../../tests/petz/native-filmstrip-stack.test.mjs)
cover 257 frames, two overlapping requests for 130 frames, forward and
reverse order, memory release and the queue limit.
