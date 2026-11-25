# The browser checkpoint could read a freed Desert Tortoise

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Desert Tortoise's destructor left the Wild West's borrowed slot naming it, so the browser checkpoint could read a freed turtle; the port's destructor clears that slot. This page gives the failure, its cause, the fix and the checks that verify it.

The Tortoise destructor also clears only the Wild West borrowed `+c98` slot
that names its own allocation, including after a Host change. This prevents
the browser checkpoint from reading a freed turtle. Native deferred retirement,
30 further updates, a checkpoint and zero-owner Close pass in WORKER; this
ownership correction is a port fix, separate from the original redraw defect.
See [retirement coverage](../../../testing/rooms-circus-and-wild-west.md#desert-tortoise-retirement-and-checkpoints).
