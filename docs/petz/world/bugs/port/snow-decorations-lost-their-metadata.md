# Snow decorations lost their metadata on a refresh

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

After a browser refresh the Snow Scene's decorations lost their metadata although their Host rows were right: Coal became physical and fell, and Carrot took a growing plant's initialization. This page gives the failure, the repair and the checks that verify it.

The confirmed port defect lost decoration metadata despite correct Host rows:
Coal became physical and fell; Carrot took inherited growing-plant initialization.
The repair leaves native readers/writers unchanged and makes no performance
claim. The 86-test focused sweep and a separately run actual-Application cleanup
regression pass; the latter verifies yielded Save All ordering and option
rollback after a later graphics failure. The both-runtime real-input workflow
covers two abrupt refreshes, exact metadata without stale numbered rows, native Close/reopen
and two zero-owner Close snapshots. Full evidence and limits are in
[Snow backdrop decoration persistence](../../../testing/rooms-snow-scene.md#snow-backdrop-decoration-persistence).
