# Approaching the Tug Toy stopped the game

During tug play, the original game measures the distance from the Tug Toy to the pet’s mouth. A distance below 20 pixels advances the pet to the tugging phase. In Reframed, the tug plan lacked the toy’s distance query and the call fell through to the `ssBringProp` error handler. This caused the reported stop in the Back Yard.

The Tug Toy’s table at RVA `0x24dc`, slot `0x304`, imports `ToySprite3D::GetToyDistFromPetMouth` from Petz 5. The [tug plan](../../../../../web/petz/native-plan-tug-on-sprite.js) uses the [shared distance calculation](../../../../../web/petz/native-edible-toy-clicks.js) with the toy’s grip point and the pet’s current mouth position.
