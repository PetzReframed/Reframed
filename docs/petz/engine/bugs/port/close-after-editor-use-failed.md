# The game could not close after the Editor was used

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

After the Editor had been used, a native Close of the game could not complete, because the port lacked the route to the Editor's SurfaceMap destructor. This page gives the failure and the check that verifies the fix; the destructor route is described on [the shell and actor update page](../../shell-and-actor-updates.md).

Recognising the Editor's SurfaceMap table restores the missing port route
that prevented native Close after Editor use; the full WORKER File transfer
check saves, restores and finds an exact playscene and completes both strict
Closes with zero retained owners.
