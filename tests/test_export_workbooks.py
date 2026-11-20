import csv
from hashlib import sha256
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

from tools.petz.export_workbooks import export_workbook


def fixture() -> dict[str, str | bytes]:
    main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    package = "http://schemas.openxmlformats.org/package/2006/relationships"
    return {
        "xl/workbook.xml": f'''<workbook xmlns="{main}" xmlns:r="{rel}"><sheets>
          <sheet name="Names &amp; notes" sheetId="42" r:id="rOne"/>
          <sheet name="Names / notes" sheetId="7" state="hidden" r:id="rTwo"/>
          </sheets></workbook>''',
        "xl/_rels/workbook.xml.rels": f'''<Relationships xmlns="{package}">
          <Relationship Id="rTwo" Type="{rel}/worksheet" Target="/xl/worksheets/two.xml"/>
          <Relationship Id="rOne" Type="{rel}/worksheet" Target="worksheets/one.xml"/>
          </Relationships>''',
        "xl/sharedStrings.xml": f'''<sst xmlns="{main}">
          <si><t>Label</t></si><si><r><t>Rich </t></r><r><t>text</t></r>
          <rPh sb="0" eb="4"><t>phonetic metadata</t></rPh></si>
          <si><t>Other</t></si></sst>''',
        "xl/worksheets/one.xml": f'''<worksheet xmlns="{main}"><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
          <row r="2"><c r="A2"><v>1.0</v></c>
          <c r="B2" t="inlineStr"><is><t>First&#9;line&#10;"quoted"</t></is></c>
          <c r="C2" t="e"><v>#DIV/0!</v></c><c r="D2" t="b"><v>1</v></c>
          <c r="E2" t="str"><v>cached</v></c><c r="F2"><f>1+1</f><v>2</v></c>
          <c r="G2" s="3"/></row><row r="9"><c r="A9"><f>2+2</f></c></row>
          </sheetData></worksheet>''',
        "xl/worksheets/two.xml": f'''<worksheet xmlns="{main}"><sheetData>
          <row r="20"><c r="Z20" t="s"><v>2</v></c></row></sheetData></worksheet>''',
        "xl/worksheets/_rels/one.xml.rels": f'''<Relationships xmlns="{package}">
          <Relationship Id="notes" Type="{rel}/comments" Target="../comments1.xml"/>
          <Relationship Id="drawing" Type="{rel}/drawing" Target="../drawings/drawing1.xml"/>
          </Relationships>''',
        "xl/comments1.xml": f'''<comments xmlns="{main}"><authors><author>Researcher</author></authors>
          <commentList><comment ref="H19" authorId="0"><text><t>First line&#10;Second line</t></text>
          </comment></commentList></comments>''',
        "xl/drawings/drawing1.xml": f'''<xdr:wsDr
          xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"
          xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="{rel}">
          <xdr:twoCellAnchor><xdr:from><xdr:col>26</xdr:col><xdr:row>3</xdr:row></xdr:from>
          <xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Reference" descr="Anatomy"/></xdr:nvPicPr>
          <xdr:blipFill><a:blip r:embed="picture"/></xdr:blipFill></xdr:pic>
          <xdr:sp><xdr:txBody><a:p><a:r><a:t>Drawing note</a:t></a:r></a:p></xdr:txBody></xdr:sp>
          </xdr:twoCellAnchor></xdr:wsDr>''',
        "xl/drawings/_rels/drawing1.xml.rels": f'''<Relationships xmlns="{package}">
          <Relationship Id="picture" Type="{rel}/image" Target="../media/image1.png"/>
          </Relationships>''',
        "xl/media/image1.png": b"\x89PNG\r\n\x1a\npreserve-exact-payload",
    }


class WorkbookExportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / "source.xlsx"
        self.output = self.root / "text"

    def write_book(self, parts=None):
        with ZipFile(self.source, "w") as archive:
            for name, content in (fixture() if parts is None else parts).items():
                archive.writestr(name, content)

    def rows(self, name):
        with (self.output / name).open(encoding="utf-8", newline="") as stream:
            return list(csv.DictReader(stream, delimiter="\t"))

    def test_cells_preserve_coordinates_types_text_and_unevaluated_formulas(self):
        self.write_book()
        digest = sha256(self.source.read_bytes()).hexdigest()
        result = export_workbook(self.source, self.output)
        self.assertEqual(result, {"sheets": 2, "cells": 10, "comments": 1, "images": 1, "placements": 1})
        rows = {row["cell"]: row for row in self.rows("01-names-notes.tsv")}
        self.assertEqual(rows["B1"]["value"], "Rich text")
        self.assertEqual(rows["B2"]["value"], 'First\tline\n"quoted"')
        self.assertEqual(rows["A2"], {"cell": "A2", "type": "n", "value": "1.0", "formula": ""})
        self.assertEqual(rows["F2"], {"cell": "F2", "type": "n", "value": "2", "formula": "1+1"})
        self.assertEqual(rows["A9"]["formula"], "2+2")
        self.assertEqual(rows["A9"]["value"], "")
        self.assertEqual(rows["C2"]["value"], "#DIV/0!")
        self.assertEqual(rows["D2"]["type"], "b")
        self.assertNotIn("G2", rows)
        self.assertEqual(self.rows("02-names-notes.tsv")[0]["cell"], "Z20")
        self.assertIn("| hidden |", (self.output / "README.md").read_text())
        self.assertEqual(sha256(self.source.read_bytes()).hexdigest(), digest)

    def test_comments_drawing_text_and_media_preserve_provenance(self):
        self.write_book()
        export_workbook(self.source, self.output)
        self.assertEqual(self.rows("comments.tsv"), [{"sheet": "Names & notes", "cell": "H19",
                         "author": "Researcher", "text": "First line\nSecond line"}])
        image = self.rows("images.tsv")[0]
        self.assertEqual((image["sheet"], image["anchor"], image["description"]),
                         ("Names & notes", "AA4", "Anatomy"))
        self.assertEqual((self.output / image["file"]).read_bytes(), fixture()["xl/media/image1.png"])
        self.assertEqual(self.rows("drawing-text.tsv")[0]["text"], "Drawing note")

    def test_rerun_is_deterministic_and_does_not_remove_unexpected_files(self):
        self.write_book()
        export_workbook(self.source, self.output)
        before = {p.relative_to(self.output): p.read_bytes() for p in self.output.rglob("*") if p.is_file()}
        export_workbook(self.source, self.output)
        self.assertEqual(before, {p.relative_to(self.output): p.read_bytes()
                                 for p in self.output.rglob("*") if p.is_file()})
        unrelated = self.output / "my-notes.txt"
        unrelated.write_text("Retain me")
        with self.assertRaisesRegex(ValueError, "unexpected files"):
            export_workbook(self.source, self.output)
        self.assertEqual(unrelated.read_text(), "Retain me")

    def test_invalid_shared_string_fails_before_writing(self):
        parts = fixture()
        parts["xl/worksheets/one.xml"] = str(parts["xl/worksheets/one.xml"]).replace("<v>0</v>", "<v>-1</v>")
        self.write_book(parts)
        with self.assertRaisesRegex(ValueError, "Invalid shared-string"):
            export_workbook(self.source, self.output)
        self.assertFalse(self.output.exists())

    def test_external_relationship_is_not_fetched_or_silently_dropped(self):
        parts = fixture()
        parts["xl/drawings/_rels/drawing1.xml.rels"] = str(parts["xl/drawings/_rels/drawing1.xml.rels"]).replace(
            'Target="../media/image1.png"', 'TargetMode="External" Target="https://example.invalid/image.png"')
        self.write_book(parts)
        with self.assertRaisesRegex(ValueError, "External relationship"):
            export_workbook(self.source, self.output)
        self.assertFalse(self.output.exists())

    def test_unsupported_merged_cells_and_shared_formulas_fail_explicitly(self):
        for replacement in ('<mergeCells><mergeCell ref="A1:B1"/></mergeCells>',
                            '<hyperlinks><hyperlink ref="A1" location="A9"/></hyperlinks>'):
            parts = fixture()
            parts["xl/worksheets/one.xml"] = str(parts["xl/worksheets/one.xml"]).replace(
                "</worksheet>", replacement + "</worksheet>")
            self.write_book(parts)
            with self.assertRaisesRegex(ValueError, "explicit export policy"):
                export_workbook(self.source, self.output)
        parts = fixture()
        parts["xl/worksheets/one.xml"] = str(parts["xl/worksheets/one.xml"]).replace("<f>1+1</f>", '<f t="shared">1+1</f>')
        self.write_book(parts)
        with self.assertRaisesRegex(ValueError, "explicit export policy"):
            export_workbook(self.source, self.output)


if __name__ == "__main__":
    unittest.main()
