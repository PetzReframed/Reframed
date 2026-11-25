# The pet name is filtered only while typing

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original adoption name boxes drop the characters a file name cannot hold only as they are typed, so a pasted name can carry them. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the code; the paste case is inferred.* The name boxes are
subclassed by `40ea10`, which drops `\/:*?<>|"`, `&` and NUL typed as
characters. On OK the pet name only loses trailing spaces, while the owner name
is also stripped of the filename characters (`441840`). A name pasted into the
box never passes through the filter, so it can carry characters that are
invalid in its file name.
