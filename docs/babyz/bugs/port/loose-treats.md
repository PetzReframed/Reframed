# Loose crackers and cookies disappeared on room import

[Documentation](../../../README.md) · [Babyz](../../README.md) · [Restore](../../storage.md)

A room file uses the Cracker Box or Cookie Jar module for both a container and its loose snacks. Restore read the container but skipped the other classes.

The [reader](../../../../web/babyz/room-restore.mjs) now checks the module, the class at `+0x208` and type 55 at `+0x228` together. The four Cracker Box classes 1 through 4 select the four shapes. Cookie Jar class 1 supplies a cookie. Each snack becomes a separate copy of its Kitchen model. An existing placement in the destination takes priority.

The [generated rooms](../../../../tests/babyz/room-toys.test.mjs) cover repeated imports, movement, duplicate snacks and unrelated classes. The original [loader](../../../../tests/babyz/test_installed_room_scenes.py), [box routines](../../../../tests/babyz/test_installed_closet_toys.py) and [treat types](../../../../tests/babyz/test_installed_event_search.py) establish the fields and classes. A room with these loose snacks saved during original gameplay has not been compared.
