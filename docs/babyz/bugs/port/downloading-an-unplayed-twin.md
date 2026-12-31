# File Manager could not download a twin before the first visit

Adopting twins opens the house with the first baby selected. Downloading the second baby from File Manager then reported invalid development even though the baby had never visited a room.

The [house](../../../../web/babyz/storage-page.mjs) creates the development record on the first visit. [Adoption export](../../../../web/babyz/house-import.mjs) now gives the downloaded copy a newborn's stages, age, days, minutes and visit count when that record is absent. It uses the local day of export. The selection and the other twin's progress stay unchanged. An existing damaged record still fails validation.

The [storage regression](../../../../tests/babyz/babyz-storage.test.mjs) adopts two babies, downloads the second, imports the copy into another house and checks that the original baby still has no visit record.
