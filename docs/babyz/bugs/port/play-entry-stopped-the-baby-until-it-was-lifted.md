# Play entry stopped the baby until it was lifted

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

After the baby had started to play on its own, the pose view's Play entry button and its frame slider left the baby still until the player lifted it. This page gives the failure, its cause, the fix and the check that verifies it.

On a room page or the house page the player presses Play entry, or moves the frame slider, once the baby has drawn its first goal. The entry played again, or the slider showed its frame, and the baby then stayed on that frame. It played again only after the player lifted it and let it go.

**Cause.** Play entry and the slider stop the baby's updates and clear its state before they show the entry's frames. The update after the entry ends goal 8 and draws the next goal ([fresh entry](../../autonomous-play.md#fresh-entry)), but goal 8 had ended with the first entry, so that update did nothing. The slider has no end that could start the baby again.

**Fix.** Play entry now starts the baby over from the entry: the [playback module](../../../../web/babyz/entry-playback.mjs) deletes its goals, turns goal processing on and adds goal 8 at priority 99, as at the page's start, and the update after the replayed entry draws the next goal. The slider keeps its rule: it stops the baby on the frame it chooses, and the baby stays there until Play entry, or a pickup and its landing, starts it again. On the house page a room the baby is not in starts no baby at the end of the entry.

**Check.** A test in [`house-travel.test.mjs`](../../../../tests/babyz/house-travel.test.mjs) binds the pose view, lets the entry end and draw the idle goal, moves the slider, which starts nothing, and presses Play entry, after which the end of the entry draws the idle goal again. With the baby's place hidden, as in a room the baby is not in, Play entry draws nothing. Run it with `node --test tests/babyz/house-travel.test.mjs`. No browser check presses Play entry.
