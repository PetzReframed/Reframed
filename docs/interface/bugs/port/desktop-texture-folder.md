# Desktop File Manager could reject custom textures

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

[File Manager](../../local-files.md) accepts BMP files as both palettes
and textures. The desktop game had a folder for palettes but no entry
for textures. A restore that included a texture could fail even when
all the files in a Rehome offer were valid.

The [desktop resource table and restore test](../../../../desktop/src/resources.rs)
give textures their own `Textures` folder. A texture and a palette can
share a file name. The test restores both with a sound bank in one
operation and checks the bytes in all three folders.
