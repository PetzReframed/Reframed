# A selected house baby could still look like the default baby

After a change of appearance or a switch between babies, the name and appearance selector showed the right baby. The drawing could still show the default baby. Some appearances even share the default eyelid colors, so a comparison with just one of those choices missed the error.

The [dolls](../../../../web/babyz/doll.mjs) need the [drawing functions](../../../../web/babyz/live-models.mjs) before the first room binds its toys. Importing those functions used to read the baby too. At that point the [storage panel](../../../../web/babyz/storage-page.mjs) had yet to set the appearance and clothing.

The [page entry](../../../../web/babyz/live-models-page.mjs) now starts the drawing after storage. The [module test](../../../../tests/babyz/house-appearance.test.mjs) checks that importing the drawing functions leaves the baby alone. The [house check](../../../../tests/babyz/check_built_house.py) picks two babies whose upper eyelid colors differ from each other and from the default. It compares both lid colors with the selected form across switching and backup restoration.
