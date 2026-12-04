# Mixed lighting during widescreen room changes

A change of time or weather could put a dark rectangle in the middle of a sunlit room. The native renderer had already copied the new 1024 × 768 backdrop while the browser was still decoding its matching edges. Entering another room could also briefly resize the playfield to Classic.

The browser reserves the wide viewport when it learns which room is opening. If a wide room is already visible, the renderer keeps its last complete frame on screen until the new backdrop and sprites can be drawn together. Each request has a revision so that a late response from an earlier lighting change cannot replace the current room.
