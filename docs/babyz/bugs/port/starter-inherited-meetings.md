# Babies mistook a new first baby for an old playmate

After restoring a different first baby from another house, a baby who stayed behind could recognize the newcomer as an old playmate. A later `.baby` download could even record a hit from the previous first baby under the newcomer's identifier.

Every house uses the same storage key for its first baby. [Playmate memories](../../../../web/babyz/storage.mjs) use that key across visits. A backup can replace the first baby while retaining later adoptions and imports. Their meetings still pointed at that key.

When the two first babies have different export identities, [Restore](../../../../web/babyz/backup.mjs) asks before replacing the local one. On confirmation it removes the displaced baby's entry from each retained baby's browser memories, including any meeting still waiting to be saved. The same transaction keeps other playmates' entries and the incoming household's memories. It leaves the original relationships inside imported files intact. Older records without both identities cannot establish a replacement.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) generate two houses with the same first baby's name. They check a pending visit, a cancelled replacement, a restore of the same baby and a retained import's next download.
