# The Vacuum failed on a mouse holding a floor toy

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Vacuum failed when a Family Room mouse held a floor toy, because the port lacked two routes on that path. This page gives the failure, its cause and the fix.

- **Port omissions found:** an early failure came from Family Room mice, which
  pick up floor toys even with an empty pet roster. The port lacked two routes
  on that path, now added and pinned:
  - Clip's Host-to-Area cast of the mouse's Host must return null, because the
    MouseSprite RTTI has no Area base;
  - the mouse's `+1ac` must be the `4ad580` `ret 4`.
