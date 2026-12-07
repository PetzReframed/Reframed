# South Seas fell back to Classic when loading its wave

The restored Petz 4 South Seas room could stay at Classic size despite widescreen
being enabled. The wider backdrop could not install because its native Beach
wave resource was searched for in the wrong module list.

The shell's general resource DLL list excludes `Area/Beach.env`. Searching that
list for the wave therefore failed even when the
[asset store](../../../../../web/petz/native-asset-store.js) had loaded the Beach
dependency. The widescreen installation correctly rejected a missing wave, but
the incorrect lookup made a complete room packet appear incomplete.

The [wide-room loader](../../../../../web/petz/native-wide-room.js) resolves
`world.restoredRoomModule('Beach')`, verifies its container and module hash,
and looks up `BEACHWAVES` as an `SPR` directly in that module. It validates the
loaded bytes and releases the resource handle after locking. The main and worker
runtimes share this loader. Missing or invalid resources still leave the current
background intact.

Four focused checks passed across the
[native integration tests](../../../../../tests/petz/native-wide-south-seas-water-integration.test.mjs)
and [dependency-loading test](../../../../../tests/petz/native-asset-store-south-seas-beach.test.mjs).
They cover lookup outside the general DLL list, dependency registration, invalid
resource handling and wave installation. A separate bounded diagnostic used the
actual 31-frame SPR and resource registry. It reproduced the global lookup miss,
installed all three lighting states at 1920 by 1080 through the direct lookup,
and confirmed that resource leases and stack frames were released. Its backdrop
surfaces were authored fixtures. Browser gameplay acceptance remains pending.
