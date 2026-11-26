# The exit door's sound stopped the game now and then

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The exit door's event-7 sound stopped the game intermittently, because the port reused a 16-byte record where the original writes a 20-byte sound handle. A static sweep and the scene soak found it; this page gives the cause and the fix.

- The exit door's event-7 sound (`5067a2`) writes a 20-byte handle into its
  0x48-byte frame at `+34..+48`; the port reused the 16-byte Case reference
  record at `+34` and stopped intermittently. The sound call takes its
  handle from fresh record views.
