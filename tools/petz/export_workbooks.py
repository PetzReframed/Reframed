"""Export the supplied XLSX research snapshots as searchable, coordinate-preserving TSV."""

from __future__ import annotations

import argparse
import csv
from hashlib import sha256
from io import StringIO
from pathlib import Path, PurePosixPath
import posixpath
import re
from xml.etree import ElementTree as ET
from zipfile import ZipFile

NS = {
    "s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
}


def text_content(element: ET.Element | None, namespace: str = "s") -> str:
    if element is None:
        return ""
    # Phonetic guides annotate a string; they are not part of its cell value.
    return "".join(
        child.text or "" if child.tag == f"{{{NS[namespace]}}}t" else text_content(child, namespace)
        for child in element if child.tag != f"{{{NS['s']}}}rPh"
    )


def relationships(archive: ZipFile, part: str) -> dict[str, tuple[str, str]]:
    path = PurePosixPath(part)
    rel_path = str(path.parent / "_rels" / (path.name + ".rels"))
    if rel_path not in archive.namelist():
        return {}
    result = {}
    for item in ET.fromstring(archive.read(rel_path)):
        target = item.attrib["Target"]
        if item.attrib.get("TargetMode") == "External":
            raise ValueError(f"External relationship is not supported: {part}: {target}")
        resolved = posixpath.normpath(posixpath.join(str(path.parent), target)) if not target.startswith("/") else target[1:]
        if resolved.startswith("../") or resolved.startswith("/") or "\\" in resolved:
            raise ValueError(f"Invalid workbook part: {resolved}")
        result[item.attrib["Id"]] = (resolved, item.attrib["Type"].rsplit("/", 1)[-1])
    return result


def tsv(rows: list[list[str]]) -> bytes:
    output = StringIO(newline="")
    writer = csv.writer(output, delimiter="\t", quoting=csv.QUOTE_ALL, lineterminator="\n")
    writer.writerows(rows)
    return output.getvalue().encode("utf-8")


def column_name(index: int) -> str:
    result = ""
    while index:
        index, remainder = divmod(index - 1, 26)
        result = chr(65 + remainder) + result
    return result


def export_workbook(source: Path, destination: Path) -> dict[str, int]:
    outputs: dict[str, bytes] = {}
    comments = [["sheet", "cell", "author", "text"]]
    pictures = [["sheet", "anchor", "name", "description", "file", "source_part"]]
    drawing_text = [["sheet", "source_part", "text"]]
    sheet_rows = []
    total_cells = 0
    with ZipFile(source) as archive:
        bad = archive.testzip()
        if bad:
            raise ValueError(f"Workbook CRC failed: {bad}")
        strings = []
        if "xl/sharedStrings.xml" in archive.namelist():
            strings = [text_content(item) for item in ET.fromstring(archive.read("xl/sharedStrings.xml"))]
        workbook_rels = relationships(archive, "xl/workbook.xml")
        media = {}
        for part in sorted(name for name in archive.namelist() if name.startswith("xl/media/") and not name.endswith("/")):
            name = PurePosixPath(part).name
            if not re.fullmatch(r"[A-Za-z0-9_-]+\.(?:png|gif|jpe?g|bmp)", name, re.IGNORECASE):
                raise ValueError(f"Unsupported embedded image: {part}")
            relative = f"media/{name}"
            if relative in outputs:
                raise ValueError(f"Duplicate embedded image name: {name}")
            outputs[relative] = archive.read(part)
            media[part] = relative
        sheets = ET.fromstring(archive.read("xl/workbook.xml")).findall("s:sheets/s:sheet", NS)
        if not sheets:
            raise ValueError("Workbook has no worksheets")
        for index, sheet in enumerate(sheets, 1):
            name = sheet.attrib["name"]
            part, kind = workbook_rels[sheet.attrib[f"{{{NS['r']}}}id"]]
            if kind != "worksheet":
                raise ValueError(f"Unsupported sheet type: {name}: {kind}")
            tree = ET.fromstring(archive.read(part))
            if tree.findall("s:hyperlinks/s:hyperlink", NS) or tree.findall("s:mergeCells/s:mergeCell", NS):
                raise ValueError(f"Links/merged cells need an explicit export policy: {name}")
            rows = [["cell", "type", "value", "formula"]]
            for cell in tree.findall("s:sheetData/s:row/s:c", NS):
                value_node, inline, formula = cell.find("s:v", NS), cell.find("s:is", NS), cell.find("s:f", NS)
                if value_node is None and inline is None and formula is None:
                    continue
                cell_type = cell.attrib.get("t", "n")
                value = value_node.text or "" if value_node is not None else ""
                if cell_type == "s":
                    string_index = int(value)
                    if not 0 <= string_index < len(strings):
                        raise ValueError(f"Invalid shared-string index: {name}!{cell.attrib['r']}")
                    value = strings[string_index]
                elif cell_type == "inlineStr":
                    value = text_content(inline)
                elif cell_type not in ("n", "b", "e", "str", "d"):
                    raise ValueError(f"Unsupported cell type: {cell_type}")
                if formula is not None and formula.attrib:
                    raise ValueError(f"Shared/array formulas need an explicit export policy: {name}!{cell.attrib['r']}")
                rows.append([cell.attrib["r"], cell_type, value, formula.text or "" if formula is not None else ""])
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "sheet"
            filename = f"{index:02d}-{slug}.tsv"
            outputs[filename] = tsv(rows)
            total_cells += len(rows) - 1
            sheet_rows.append((name, filename, len(rows) - 1, sheet.attrib.get("state", "visible")))
            for related, rel_kind in relationships(archive, part).values():
                if rel_kind == "comments":
                    note_tree = ET.fromstring(archive.read(related))
                    authors = [author.text or "" for author in note_tree.findall("s:authors/s:author", NS)]
                    for note in note_tree.findall("s:commentList/s:comment", NS):
                        author_id = int(note.attrib["authorId"])
                        if not 0 <= author_id < len(authors):
                            raise ValueError(f"Invalid comment author: {name}!{note.attrib['ref']}")
                        comments.append([name, note.attrib["ref"], authors[author_id], text_content(note)])
                elif rel_kind == "drawing":
                    drawing = ET.fromstring(archive.read(related))
                    drawing_rels = relationships(archive, related)
                    for anchor in drawing:
                        position = anchor.find("xdr:from", NS)
                        location = "absolute"
                        if position is not None:
                            column_text = position.findtext("xdr:col", namespaces=NS)
                            row_text = position.findtext("xdr:row", namespaces=NS)
                            if column_text is None or row_text is None:
                                raise ValueError(f"Incomplete drawing anchor: {name}")
                            col, row = int(column_text) + 1, int(row_text) + 1
                            if col < 1 or row < 1:
                                raise ValueError(f"Negative drawing anchor: {name}")
                            location = f"{column_name(col)}{row}"
                        for picture in anchor.findall(".//xdr:pic", NS):
                            props = picture.find("xdr:nvPicPr/xdr:cNvPr", NS)
                            blip = picture.find(".//a:blip", NS)
                            if props is None or blip is None:
                                raise ValueError(f"Incomplete drawing picture: {name}")
                            image_part, image_kind = drawing_rels[blip.attrib[f"{{{NS['r']}}}embed"]]
                            if image_kind != "image" or image_part not in media:
                                raise ValueError(f"Unresolved embedded image: {name}: {image_part}")
                            pictures.append([name, location, props.attrib.get("name", ""),
                                             props.attrib.get("descr", ""), media[image_part], image_part])
                        text = text_content(anchor, "a")
                        if text:
                            drawing_text.append([name, related, text])
        if len(comments) > 1:
            outputs["comments.tsv"] = tsv(comments)
        if len(pictures) > 1:
            outputs["images.tsv"] = tsv(pictures)
        if len(drawing_text) > 1:
            outputs["drawing-text.tsv"] = tsv(drawing_text)
        lines = ["# Searchable workbook export", "", f"Source: `{source.name}`",
                 f"SHA-256: `{sha256(source.read_bytes()).hexdigest()}`", "",
                 "One TSV record per populated cell; original A1 coordinates are retained.",
                 "Shared/inline strings are resolved. Numeric values retain their original serialized text;",
                 "styles and date/number display formatting are not applied. Formula text and cached values",
                 "are separate; formulas are never evaluated. Tabs/newlines/quotes in values use TSV quoting.",
                 "Formatting-only cells are omitted. Sheet order and visibility are listed below.", "",
                 "| Worksheet | Cell records | Visibility | Text |", "|---|---:|---|---|"]
        for name, filename, count, state in sheet_rows:
            label = name.replace("|", "\\|").replace("\n", " ")
            lines.append(f"| {label} | {count} | {state} | [{filename}]({filename}) |")
        lines += ["", "Cell types: `s` shared string, `inlineStr` inline string, `n` number,",
                  "`b` boolean, `e` error, `str` cached formula string, `d` ISO date.", ""]
        for extra in ("comments.tsv", "images.tsv", "drawing-text.tsv"):
            if extra in outputs:
                lines.append(f"- [{extra}]({extra})")
        if media:
            lines += ["", "Images are original embedded payloads, not newly rendered worksheet screenshots.",
                      "The image index retains sheet/anchor references, not cropping or display transforms.", ""]
            lines += [f"- [{relative}]({relative})" for relative in media.values()]
        outputs["README.md"] = ("\n".join(lines) + "\n").encode("utf-8")
    destination.mkdir(parents=True, exist_ok=True)
    existing = {path.relative_to(destination).as_posix() for path in destination.rglob("*") if path.is_file()}
    extra = existing - outputs.keys()
    if extra:
        raise ValueError(f"Output has unexpected files; refusing to leave stale exports: {sorted(extra)}")
    for relative, payload in outputs.items():
        path = destination.joinpath(*PurePosixPath(relative).parts)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)
    return {"sheets": len(sheet_rows), "cells": total_cells, "comments": len(comments) - 1,
            "images": len(media), "placements": len(pictures) - 1}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    result = export_workbook(args.source, args.destination)
    print(", ".join(f"{name}={value}" for name, value in result.items()))


if __name__ == "__main__":
    main()
