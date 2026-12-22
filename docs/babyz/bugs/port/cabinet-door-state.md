# Cabinet doors closed on reload

Open the refrigerator or freezer, a Kitchen wall cabinet, the food closet or the medicine cabinet. A reload used to shut every door. Leaving the Clothes Closet and coming back also shut the medicine cabinet.

## Original behavior

`Sprite_Bi_State_Alpo` keeps a state for each named fixture in its room. When its twelfth constructor argument is true, it writes that state on deletion (VA `0x6589b0`) and reads it in `Init` (`0x658de7`). The Kitchen passes true for `R_Cab`, `Freezer`, `Fridge`, `M_Cab` and `L_Cab` (RVAs `0x144b`, `0x1b3b`, `0x20bb`, `0x262b` and `0x2a5b`). So does the Clothes Closet for `MedCab` (RVA `0x1d81`). The microwave's opening uses a separate flag.

## Browser behavior

The [Kitchen cabinets](../../../../web/babyz/kitchen-fridge.mjs) and [two closets](../../../../web/babyz/closet.mjs) save each door when it changes. They use `babyz:Kitchen:door:<name>` for `fridge`, `freezer`, `left`, `middle` and `right`, and `babyz:Clothes Closet:door:medicine` for the medicine cabinet. Only `1` opens a door. A shut door stores `0`. Missing or unavailable storage leaves the door shut on load. The left cabinet keeps its saved choice for a wider layout when the room is too narrow to use it.

Restoring a door plays no sound. The medicine and food closets start with their usual first page and full slots. A [magnet](../../../../web/babyz/intercom.mjs) on an open door and food stains covered by an open fixture stay hidden until that door closes.

## Checks

The [Kitchen](../../../../tests/babyz/test_installed_fridge.py) and [Clothes Closet](../../../../tests/babyz/test_installed_medicine_cabinet.py) installation comparisons check the constructor calls. The [Kitchen test](../../../../tests/babyz/kitchen-spoon.test.mjs) reloads after opening all five doors, closes some and checks the narrow layout. The [magnet test](../../../../tests/babyz/kitchen-magnets.test.mjs) moves a letter to the freezer and reloads. The [medicine cabinet test](../../../../tests/babyz/medicine-cabinet.test.mjs) checks return, reload and slot refill.
