# Searchable workbook export

Source: `reference-11d4Pkf.xlsx`
SHA-256: `15498e306a5ea9a7011a4297413173661087f4e4c098db5934fe4b8a851551b7`

One TSV record per populated cell; original A1 coordinates are retained.
Shared/inline strings are resolved. Numeric values retain their original serialized text;
styles and date/number display formatting are not applied. Formula text and cached values
are separate; formulas are never evaluated. Tabs/newlines/quotes in values use TSV quoting.
Formatting-only cells are omitted. Sheet order and visibility are listed below.

| Worksheet | Cell records | Visibility | Text |
|---|---:|---|---|
| Catz Addballz (PB) | 442 | visible | [01-catz-addballz-pb.tsv](01-catz-addballz-pb.tsv) |
| Catz Addballz (Mixed) | 442 | visible | [02-catz-addballz-mixed.tsv](02-catz-addballz-mixed.tsv) |
| Catz Ballz | 729 | visible | [03-catz-ballz.tsv](03-catz-ballz.tsv) |
| Dogz Addballz | 204 | visible | [04-dogz-addballz.tsv](04-dogz-addballz.tsv) |
| Dogz Ballz | 729 | visible | [05-dogz-ballz.tsv](05-dogz-ballz.tsv) |
| Paintballz | 221 | visible | [06-paintballz.tsv](06-paintballz.tsv) |

Cell types: `s` shared string, `inlineStr` inline string, `n` number,
`b` boolean, `e` error, `str` cached formula string, `d` ISO date.

- [comments.tsv](comments.tsv)
- [images.tsv](images.tsv)

Images are original embedded payloads, not newly rendered worksheet screenshots.
The image index retains sheet/anchor references, not cropping or display transforms.

- [media/image1.png](media/image1.png)
- [media/image10.png](media/image10.png)
- [media/image11.png](media/image11.png)
- [media/image12.png](media/image12.png)
- [media/image2.png](media/image2.png)
- [media/image3.png](media/image3.png)
- [media/image4.gif](media/image4.gif)
- [media/image5.png](media/image5.png)
- [media/image6.png](media/image6.png)
- [media/image7.gif](media/image7.gif)
- [media/image8.gif](media/image8.gif)
- [media/image9.gif](media/image9.gif)
