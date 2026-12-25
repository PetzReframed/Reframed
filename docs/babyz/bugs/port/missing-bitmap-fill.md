# A missing bitmap hid saved details

An imported baby could lose a curl, its painted markings and even the
following curls if one bitmap was missing. The house had treated the
missing file as a bad attachment and stopped extending the hairstyle.

`Linez::CleanupTextureInfo` clears the texture number when a listed bitmap
has no image, both on the ball (`0x4b8811`) and on its paint (`0x4b891b`).
The house keeps those rows in their original order. It looks up names in
its own converted textures and never opens a path from an import. A loaded
transparent texture still hides the pixels it covers.

[Generated imports](../../../../tests/babyz/house-appearance.test.mjs)
pair an unavailable bitmap with a stock one and check both attachments
and their paint. [Drawing checks](../../../../tests/babyz/test_saved_appearance.py)
compare the live and prepared pictures, including a plain fill outside
the range for textured balls. [Restore](../../../../tests/babyz/babyz-storage.test.mjs)
also checks exact retakes from houses that skipped the missing texture.
