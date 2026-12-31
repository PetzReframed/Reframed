# Formats

[Documentation](../README.md)

Petz, Oddballz and Babyz share asset conversion tools and picture formats. For pet and breed files, see [Petz 5 formats](../petz/formats/README.md).

| Page | Contents |
| --- | --- |
| [Build the Babyz house](../babyz/assets.md) | Convert, verify and rebuild the stock Babyz files. |
| [Game assets as named files (`resources/petz/`)](asset-layout.md) | How the build reconstructs the original asset bytes from named files in `resources/petz/`. |
| [Converted formats: sprites, sounds and body animations](converted-formats.md) | Package layouts for sprites, PCM sounds and body animations, including how to reconstruct the original bytes. |
| [JPEG XL pictures](jpeg-xl-pictures.md) | Lossless JPEG XL images and the metadata needed to reconstruct the original bitmap files. |
| [Browser interface localization](localization.md) | How the interface looks up and validates English text, and which strings the catalog covers. |

## Bugs

### Port

| Bug | Summary |
| --- | --- |
| [Font packets made with the Hebrew code page stopped the game on accented names](bugs/port/font-packets-made-with-the-hebrew-code-page.md) | With font packets built on code page 1255, the game stopped when the Case first displayed an accented pet name. |
