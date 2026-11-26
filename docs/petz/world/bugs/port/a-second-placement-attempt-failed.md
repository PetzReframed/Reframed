# A second placement attempt of a new Editor object failed

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Editor's placement retries took a fresh view of the frame's Case link for each attempt, which cleared the Case reference, so any second attempt failed. This page gives the failure and its cause.

A fresh view per attempt made the link's
self-pointers resolve to the first view and cleared the Case reference, so
any second attempt failed (port bug, fixed).
