# Imported babies arrived without their saved outfit

Opening a saved baby in the stock house showed the default clothes. The room had the clothing models, but only pages built for a specific save included the catalog that matches a clothing record to a model. The browser could neither dress the baby from those records nor put wardrobe changes into a downloaded copy.

The [page builder](../../../../tools/babyz/pose_preview.py) now includes the catalog in the stock house. The [wardrobe reader](../../../../web/babyz/care-fields.mjs) checks the garment kind, module and description before enabling changes. Downloads preserve unavailable garments and can carry [independent changes](../../clothing.md#taking-an-outfit-with-a-saved-baby).

The [house appearance test](../../../../tests/babyz/test_house_appearance.py) builds a room with a hat and checks its catalog entry. The [container check](../../../../tests/babyz/check_built_house.py) generates a baby wearing socks and checks the saved outfit on import, restore and download.
