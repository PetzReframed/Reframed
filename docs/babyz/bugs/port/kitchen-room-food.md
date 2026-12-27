# The Kitchen skipped loose food on Restore

The installed Kitchen host has a Milk Bottle on the floor as well as the one in the refrigerator. Opening the room file in the house used to skip the loose bottle. The browser saves all food together, so a save containing just that bottle would also remove the jars and bowls on the shelves.

The [room reader](../../../../web/babyz/room-restore.mjs) passes the centres of the saved poses to the [Kitchen](../../../../web/babyz/kitchen-fridge.mjs). It recognizes only the two utensils and the food models present in the room. It prepares the whole inventory in memory and keeps the cabinet contents with it. An existing food save prevents replacement. A new save while the confirmation is open cancels the restore.

The [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs) load two bottles, a Spoon and three jars, reopen the room and check the shelf slots. A turned bottle uses the centre of its saved picture. A bottle from a larger room fits inside the smaller room. Repeating the import leaves the saved inventory intact.
