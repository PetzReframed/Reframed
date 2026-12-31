# Blank lines in imported clothing could stop the closet

[Documentation](../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

[File Manager](../../local-files.md) accepted a garment after comparing
its rows without comments or empty lines. The
[clothing parser](../../../../web/petz/native-lnz-parser.js) saw the
uploaded spacing. A blank after the texture list ended the section
before the size row. Taking the item from the closet could then stop
the game. In flat clothing a blank could hide the remaining parts.

The [reader](../../../../web/petz/browser-item-file.js) now applies
matching edits within the template's section boundaries. Removing all
breaks would also be wrong. Elephant Nose has unused paint rows after
a blank that would become attachment remaps if joined to the section.
The reader keeps counts separate from the editable ball coordinates.
For a new model it writes the exact section name and the validated rows.
A pattern can specify the default dimensions of 256 by 256 explicitly.
The original download stays intact.

[Import tests](../../../../tests/petz/browser-item-file.test.mjs) cover
added and missing breaks, section spelling, invalid counts and an
embedded pattern loaded by the closet for both species.
