# Kitchen cabinet and window sounds used wrong output records

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Two sound calls of the Kitchen were given wrong output records by the port: the cabinet's PlayFoleySound one outside heap memory, and the window's RunClicks a 16-byte rectangle record for its 20-byte sound handle. This page gives the failure, its cause and the fix.

That check
found and fixed two port faults: the cabinet's PlayFoleySound (`4e0530`) gave
the sound call an output record outside heap memory, and the window's
RunClicks (`10001600`) reused the 16-byte `ClosedA` rectangle record for its
20-byte sound handle at the same frame offset.
