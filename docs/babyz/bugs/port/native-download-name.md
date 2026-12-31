# A downloaded baby could arrive with a different name

The original game reads the name from the filename when it opens a baby (`0x5fe591–0x5fe5a7`). Downloading a copy of an imported baby used to add a prefix even when the name in the header was a valid original filename.

[Download .baby](../../storage.md#download-the-current-baby) and File Manager now use the saved name when it fits the original twelve-byte field and Windows filename rules. A longer or unsafe name gets a safe backup filename. The name inside the save stays intact. A browser can still add a suffix when a file already exists in the download folder.

[The storage tests](../../../../tests/babyz/babyz-storage.test.mjs) generate a baby and check the filename after export, import and download. They also check the safe fallback and the untouched bytes of the backup. Loading the download in the original Windows application remains unverified.
