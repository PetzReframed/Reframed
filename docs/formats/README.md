# Formats

[Documentation](../README.md)

File formats both games use: the asset tree, the converted forms the games store and send, JPEG XL pictures and the localization catalog. Petz 5's pet and breed files are in [Petz 5's formats](../petz/formats/README.md).

| Page | Contents |
| --- | --- |
| [Game assets as named files (`resources/petz/`)](asset-layout.md) | The `resources/petz/` tree of named files and the build that makes the runtime's exact bytes from it. |
| [Converted formats: sprites, sounds and body animations](converted-formats.md) | Sprites, PCM sounds and body animations as packages that rebuild their exact bytes. |
| [JPEG XL pictures](jpeg-xl-pictures.md) | The project's picture format: a bitmap as a lossless JPEG XL picture and a recipe that rebuilds its exact bytes. |
| [Browser interface localization](localization.md) | The English catalog of the browser interface, its lookup and validation, and what is not translated. |

## Bugs

Defects of the original game and of this port in this area, one page each: `bugs/original/` and `bugs/port/`.

### Port

| Bug | Summary |
| --- | --- |
| [Font packets made with the Hebrew code page stopped the game on accented names](bugs/port/font-packets-made-with-the-hebrew-code-page.md) | Font packets carried the Hebrew code page. |
