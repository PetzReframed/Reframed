# Compact Shelf buttons could not open Help or Egg Info

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

At `1150:142b`, releasing the Help button inside its rectangle sends event 10 and opens the Help index. At `1150:1499`, the Info button sends event 11 and selects the first egg outside its tray. With all eggs home it selects the All Oddballz page.

A compact bundle can supply the Shelf button artwork and either feature independently of the physical toy owners. The compact Shelf previously searched for drawable and clickable buttons starting at index 4, leaving Help (0) and Info (1) unreachable. It now registers each available control and uses the rectangle published from its current filmstrip frame on draw. [Shelf input](../../../../web/oddballz/shelf-contents.js) · [Authored pointer replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)

The bounded replay passed. It opens Help by clicking the Shelf, checks the Egg Info command with every egg home, then takes Alder’s egg from the tray and checks that the next Info press selects its page.
