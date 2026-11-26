# The Parrot Plush never calms down

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Parrot Plush never resets its count of matching scans when an overlap ends, so after its first 14 matches every later match makes it squawk at once. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the code.* The Parrot Plush counts matching scans like the
other plush toys, but it never resets the count when the overlap ends. After
its first 14 matches, every later scan that finds a match makes it squawk at
once, with a random sound and a random animation. An overlapping sprite with
adjective 0 = 0 counts as a match on a 10% roll whatever its type, and the
roll's result stays armed for the rest of that scan.
