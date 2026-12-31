# Bringing a pet to Petz Reframed Online

Sign in and select one Petz 5 `.pet` file. If the pet uses a custom breed, select its matching `.cat` or
`.dog` in the same file picker. Include loose textures and a palette if needed. The picker accepts a `.pzsound` pack with the pet,
but Online does not play its sounds.
Select individual files directly. Extract archives before choosing them.

## Files and limits

| File | Limit |
| --- | --- |
| One saved pet | 1 MiB |
| Matching breed file | 4 MiB |
| Each loose texture | 256 by 256 pixels, uncompressed 8-bit BMP |
| One palette | 8 MiB, uncompressed 8-bit BMP with 256 colors |
| One sound pack | 32 MiB |
| All companion files together | 64 files and 32 MiB |

The [file picker](../../web/online/upload.js) checks the two saved life stages for names in the texture list.
A matching BMP is a texture. Another indexed BMP is treated as the palette. For custom breeds the picker
uses the [Local Files reader](../../web/petz/browser-local-files-types.js) to check the breed program and
resources. A file that passes the upload checks can still depend on resources the game cannot load.

The [Online renderer](../../tools/petz/online/render.mjs) recognizes saved texture paths with spaces
and optional tiling dimensions from 1 through 256. It keeps the bitmap and color mapping intact.
The preview samples a 256 by 256 area, so a pattern on a pet saved with a smaller tiling area may
sit differently on its coat. This adjustment affects only the sprite. The saved file stays unchanged.

## Privacy and retention

Each account has one online pet. Uploading a replacement removes the previous pet and all its companion
files together. Keep a local copy. Deleting the online pet removes the whole bundle. The server drops
the player record after seven days without a login, including when the next login comes after the deadline.

The [private store](../../server/online/pets.py) keeps the original bytes in the player database.
A save may include profile comments and family information. The public summary contains only the pet's
name, breed and species. The game runner receives a separate copy. Its changes never update the upload.

The server checks the [saved pet](../../server/petz/pet_file.py) and applies the
[Rehome file rules](../../server/petz/rehoming.py) for names, sizes, breed references and signatures.
The companion check on the server reads only file headers. Uploaded filenames are resource identifiers.
The database stores each file as bytes under the authenticated player's ID and a sequence number.
The player transaction replaces the bundle, and foreign keys remove it when the player is deleted.

The [storage tests](../../tests/online/test_pets.py) cover isolated copies, replacements, rollback,
deletion, removal on player expiry, malformed files and upload limits.
