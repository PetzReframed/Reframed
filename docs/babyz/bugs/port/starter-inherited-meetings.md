# Babies mistook a new first baby for an old playmate

After restoring a different first baby from another house, a baby who stayed behind could recognize the newcomer as an old playmate. A later `.baby` download could even record a hit from the previous first baby under the newcomer's identifier.

Every house uses the same storage key for its first baby. [Playmate memories](../../../../web/babyz/storage.mjs) use that key across visits. A backup can replace the first baby while retaining later adoptions and imports. Their meetings still pointed at that key.

[Restore](../../../../web/babyz/backup.mjs) asks before replacing a saved first baby when the incoming identity differs or is missing. On confirmation it removes the displaced baby's entry from each retained baby's browser memories, including any meeting still waiting to be saved. The same transaction keeps other playmates' entries and the incoming household's memories. It leaves the original relationships inside imported files intact.

The local first baby can also lack an identity, especially before **Save**. A baby staying here can already remember that playmate. Restore asks before clearing such memories even if both babies have the same name or neither has an ID. With no affected memories, a fresh house can still load a backup directly. If a first meeting takes place while the gallery is restoring, the player can retry and review the choice before any replacement.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) generate two houses with the same first baby's name. They check a pending visit, a cancelled replacement, a restore of the same baby and a retained import's next download.

The [backup tests](../../../../tests/babyz/babyz-backup.test.mjs) start with an unidentified first baby. They cover a visitor at Grandma's House, a pending introduction, a meeting during photo restore and a subsequent native download that keeps another playmate's record.
