"""Opt-in Edge editor checks on private copies; no original writes or uploads."""

import hashlib
import re
import struct
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from petz.assets import PeFile

ROOT = Path(__file__).resolve().parents[1]
URL = "http://127.0.0.1:8000"
SAMPLE = ROOT / "local" / "pet-samples" / "Chip.pet"
SOURCE_HASH = "1f9a310921376c8a1a8af9a3ae7854ef5c0eb2939eef74b7ba37a466cc659c7c"


def upload(page, data: bytes, name: str = "fixture.pet") -> None:
    page.locator("#editor-file").set_input_files(
        {"name": name, "mimeType": "application/octet-stream", "buffer": data}
    )
    expect(page.locator("#editor-status")).to_contain_text(f"Opened {name} locally.")
    expect(page.locator("#error")).to_be_hidden()


def download(page, expected: bytes | None = None, name: str | None = None) -> bytes:
    page.locator("#editor-export-ack").check()
    with page.expect_download() as event:
        page.locator("#editor-export").click()
    result = event.value
    data = Path(result.path()).read_bytes()
    result.delete()
    if expected is not None:
        assert data == expected, "Downloaded bytes differ from the independent expected copy"
    if name is not None:
        assert result.suggested_filename == name
    return data


def pet_copy(source: bytes, definition: bytes, stage: str = "adult") -> bytes:
    """Independent sequential-string reconstruction and checksum oracle."""
    start = 5998 if stage == "adult" else source.index(b"\0", 5998) + 5
    end = source.index(b"\0", start)
    result = bytearray(source[:start] + definition + source[end:])
    marker = result.index(b"PFMAGICPETZIII\0")
    struct.pack_into("<H", result, 798, sum(result[816:marker]) & 65535)
    struct.pack_into("<H", result, 796, 0)
    struct.pack_into("<H", result, 796, sum(result[:816]) & 65535)
    return bytes(result)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(accept_downloads=True, viewport={"width": 1600, "height": 1100})
    page = context.new_page()
    requests, errors, dialogs = [], [], []
    page.on("request", lambda request: requests.append((request.method, request.url)))
    page.on("pageerror", lambda error: errors.append(str(error)))
    accept_dialog = True

    def handle_dialog(dialog) -> None:
        dialogs.append(dialog.message)
        if accept_dialog:
            dialog.accept()
        else:
            dialog.dismiss()

    page.on("dialog", handle_dialog)
    response = page.goto(f"{URL}/editor")
    assert response.status == 200
    page.locator("#editor-advanced").evaluate("(el) => { el.open = true; }")
    expect(page.locator("#editor-status")).to_have_text("No file open.")
    expect(page.locator("#editor-export")).to_be_disabled()
    page.evaluate("""() => {
        localStorage.setItem('editor-regression', 'unchanged');
        sessionStorage.setItem('editor-regression', 'unchanged');
    }""")
    original_storage = page.evaluate("() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]")
    original_databases = page.evaluate("async () => await indexedDB.databases()")
    codec = page.evaluate("""async () => {
        const {encodeLnzText, decodeLnzText, findBytes} = await import('/lnz-text.js');
        const check = (condition, message) => { if (!condition) throw new Error(message); };
        const bytes = Uint8Array.from({length: 255}, (_, index) => index + 1);
        const text = decodeLnzText(bytes), restored = encodeLnzText(text);
        check(bytes.every((value, index) => restored[index] === value), '255-byte codec round trip');
        for (const invalid of ['\\0', '\\u{1F600}', '\\u4E2D', '\\uFFFD', 1, null]) {
            let rejected = false;
            try { encodeLnzText(invalid); } catch { rejected = true; }
            check(rejected, 'Invalid text not rejected');
        }
        for (const invalid of [new Uint8Array([0]), [], null]) {
            let rejected = false;
            try { decodeLnzText(invalid); } catch { rejected = true; }
            check(rejected, 'Invalid bytes not rejected');
        }
        let seed = 90210;
        const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
        for (let run = 0; run < 500; run++) {
            const haystack = Uint8Array.from({length: random(300)}, () => random(4));
            const needle = Uint8Array.from({length: 1 + random(64)}, () => random(4));
            const start = random(haystack.length + 1);
            let expected = -1;
            for (let offset = start; offset <= haystack.length - needle.length; offset++) {
                if (needle.every((value, index) => value === haystack[offset + index])) { expected = offset; break; }
            }
            check(findBytes(haystack, needle, start) === expected, 'Hex search oracle mismatch');
        }
        check(findBytes(new Uint8Array(4096), new Uint8Array(64), 4000) === 4000, '64-byte search');
        return 'PASS codec: all 255 nonzero bytes, invalid input, 501 search cases';
    }""")
    print(codec)
    source = SAMPLE.read_bytes()
    assert hashlib.sha256(source).hexdigest() == SOURCE_HASH
    upload(page, source, "Chip.pet")
    expect(page.locator("#editor-resource-title")).to_have_text("Adult definition")
    expect(page.locator("#editor-export")).to_be_disabled()
    expect(page.locator("#editor-apply")).to_be_disabled()
    download(page, source, "Chip.edited.pet")
    page.locator("#editor-tree button[data-key=whole]").click()
    expect(page.locator("#editor-text")).to_be_disabled()
    page.locator("#editor-tree button[data-key=adult]").click()

    # A controlled CRLF definition exercises byte/caret mapping without relying on game text.
    fixture = pet_copy(source, b"[Example]\r\nabc\r\n")
    upload(page, fixture)
    page.locator("#editor-text").evaluate("(el) => { el.setSelectionRange(10, 11); el.dispatchEvent(new Event('select')); }")
    expect(page.locator("#editor-offset")).to_have_value("0x00001779")  # 5998 + 11 (CRLF normalized).
    page.locator('[data-offset="6010"]').click()
    assert page.locator("#editor-text").evaluate("(el) => el.selectionStart") == 11
    page.locator("#editor-offset").fill("0x1770")
    page.locator("#editor-go").click()
    assert page.locator(".hex-byte[data-offset]").count() == 256
    page.locator("#editor-hex-search").fill("5B 45 78 61")
    page.locator("#editor-find").click()
    expect(page.locator("#editor-status")).to_contain_text("0x0000176E")
    page.locator("#editor-offset").fill("999999999")
    page.locator("#editor-go").click()
    expect(page.locator("#error")).to_contain_text("outside this file")
    page.locator("#editor-hex-search").fill("GG")
    page.locator("#editor-find").click()
    expect(page.locator("#error")).to_contain_text("complete hexadecimal")
    print("PASS local import, copy gate, no-op export, read-only regions, CRLF caret and paged/search hex")

    baseline = page.locator("#editor-text").input_value()
    page.locator("#editor-text").fill(baseline + "; added\n")
    expect(page.locator("#editor-export")).to_be_disabled()
    expect(page.locator("#editor-hex-note")).to_contain_text("Apply or discard")
    accept_dialog = False
    page.locator("#editor-tree button[data-key=juvenile]").click()
    expect(page.locator("#editor-resource-title")).to_have_text("Adult definition")
    page.locator("#editor-file").set_input_files({"name": "declined.pet", "mimeType": "application/octet-stream", "buffer": source})
    expect(page.locator("#editor-status")).to_contain_text("Open cancelled")
    expect(page.locator("#editor-text")).to_have_value(baseline + "; added\n")
    accept_dialog = True
    page.locator("#editor-apply").click()
    expect(page.locator("#error")).to_be_hidden()
    edited = pet_copy(fixture, b"[Example]\r\nabc\r\n; added\r\n")
    download(page, edited)
    page.locator("#editor-undo").click()
    download(page, fixture)
    page.locator("#editor-redo").click()
    download(page, edited)
    page.locator("#editor-hex-source").select_option("original")
    expect(page.locator("#editor-hex-note")).to_contain_text("synchronization is paused")
    page.locator("#editor-reset").click()
    download(page, fixture)
    expect(page.locator("#editor-history")).to_contain_text("Undo 0 | Redo 0")
    page.locator("#editor-hex-source").select_option("current")
    print("PASS CRLF-preserving growth, exact byte/checksum export, undo/redo/reset, draft discard guards")

    for ending, selected_ending in [(b"\n", "lf"), (b"\r", "cr"), (b"\r\n", "crlf")]:
        candidate = pet_copy(source, b"a" + ending + b"b" + ending)
        upload(page, candidate)
        page.locator("#editor-text").fill("a\nb\nc\n")
        page.locator("#editor-apply").click()
        download(page, pet_copy(source, ending.join([b"a", b"b", b"c", b""])))
        page.locator("#editor-line-endings").select_option(selected_ending)
        page.locator("#editor-apply").click()
        expect(page.locator("#editor-status")).to_contain_text("No byte changes")
        expect(page.locator("#editor-history")).to_contain_text("Undo 1 | Redo 0")
    mixed = pet_copy(source, b"a\r\nb\nc\rd")
    upload(page, mixed)
    download(page, mixed)
    page.locator("#editor-text").fill("a\nb\nc\nd\nx")
    page.locator("#editor-apply").click()
    expect(page.locator("#error")).to_contain_text("Choose CRLF, LF or CR")
    page.locator("#editor-line-endings").select_option("lf")
    page.locator("#editor-apply").click()
    download(page, pet_copy(source, b"a\nb\nc\nd\nx"))
    upload(page, pet_copy(source, b"no breaks"))
    page.locator("#editor-text").fill("new\nbreak")
    page.locator("#editor-apply").click()
    expect(page.locator("#error")).to_contain_text("Choose CRLF, LF or CR")
    page.locator("#editor-line-endings").select_option("crlf")
    page.locator("#editor-apply").click()
    download(page, pet_copy(source, b"new\r\nbreak"))
    for unsupported in ["bad \U0001f600", "bad \0"]:
        page.locator("#editor-text").evaluate("(el, value) => { el.value = value; el.dispatchEvent(new Event('input')); }", unsupported)
        page.locator("#editor-apply").click()
        expect(page.locator("#error")).to_be_visible()
        expect(page.locator("#editor-text")).to_have_value(unsupported)
        expect(page.locator("#editor-export")).to_be_disabled()
        expect(page.locator("#editor-history")).to_contain_text("Undo 1 | Redo 0")
    page.locator("#editor-discard").click()
    download(page, pet_copy(source, b"new\r\nbreak"))
    print("PASS all newline modes, exact mixed no-op, explicit normalization, Unicode/NUL errors retain drafts")

    for invalid_name, invalid_data in [("broken.pet", b"bad"), ("wrong.txt", source), ("broken.cat", b"MZ")]:
        page.locator("#editor-file").set_input_files({"name": invalid_name, "mimeType": "application/octet-stream", "buffer": invalid_data})
        expect(page.locator("#error")).to_be_visible()
        expect(page.locator("#editor-status")).to_contain_text("previous document is retained")
        download(page, pet_copy(source, b"new\r\nbreak"))

    upload(page, source, "<img src=x onerror=alert(1)>.pet")
    download(page, source, "_img src=x onerror=alert(1)_.edited.pet")
    assert page.locator("img").count() == 0
    page.locator("#editor-tree button[data-key=juvenile]").click()
    page.locator("#editor-text").fill("")
    page.locator("#editor-line-endings").select_option("lf")
    page.locator("#editor-apply").click()
    expect(page.locator("#editor-resource-title")).to_have_text("Juvenile definition")
    download(page, pet_copy(source, b"", "juvenile"))
    page.locator("#editor-undo").click()
    download(page, source)
    print("PASS safe filename display/export, juvenile selection and empty-definition copy")

    # Delay reads deterministically; newer imports and close must cancel older completions.
    page.evaluate("""() => {
        const original = File.prototype.arrayBuffer;
        globalThis.pendingEditorReads = [];
        File.prototype.arrayBuffer = function () {
            const file = this;
            if (file.name.startsWith('slow')) return new Promise(resolve => {
                globalThis.pendingEditorReads.push(() => original.call(file).then(resolve));
            });
            return original.call(file);
        };
        globalThis.restoreEditorReads = () => { File.prototype.arrayBuffer = original; };
    }""")
    page.locator("#editor-file").set_input_files({"name": "slow.pet", "mimeType": "application/octet-stream", "buffer": fixture})
    expect(page.locator("#editor-status")).to_have_text("Reading a local copy...")
    upload(page, source, "newer.pet")
    page.evaluate("async () => { for (const release of pendingEditorReads.splice(0)) await release(); }")
    download(page, source)
    draft_text = page.locator("#editor-text").input_value() + "; pending draft"
    page.locator("#editor-text").fill(draft_text)
    page.locator("#editor-file").set_input_files({"name": "slow-cancel.pet", "mimeType": "application/octet-stream", "buffer": fixture})
    accept_dialog = False
    page.locator("#editor-file").set_input_files({"name": "cancelled.pet", "mimeType": "application/octet-stream", "buffer": fixture})
    accept_dialog = True
    page.evaluate("async () => { for (const release of pendingEditorReads.splice(0)) await release(); }")
    expect(page.locator("#editor-status")).to_contain_text("Open cancelled")
    expect(page.locator("#editor-text")).to_be_enabled()
    expect(page.locator("#editor-text")).to_have_value(draft_text)
    page.locator("#editor-discard").click()
    page.locator("#editor-file").set_input_files({"name": "slow-close.pet", "mimeType": "application/octet-stream", "buffer": fixture})
    page.locator("#editor-close").click()
    page.evaluate("async () => { for (const release of pendingEditorReads.splice(0)) await release(); restoreEditorReads(); }")
    expect(page.locator("#editor-status")).to_have_text("No file open.")
    expect(page.locator("#editor-export")).to_be_disabled()
    print("PASS malformed imports retain current bytes, stale imports ignored, close cancels pending reads")

    breed_hashes = {}
    for extension in ["dog", "cat"]:
        path = next((ROOT / "assets" / "source" / "Resource").rglob(f"*.{extension}"))
        data = path.read_bytes()
        breed_hashes[path] = hashlib.sha256(data).hexdigest()
        upload(page, data, path.name)
        before = page.locator("#editor-text").input_value()
        download(page, data)
        # Same-width text edits must not consume a section slot or grow the file.
        assert len(before) > 2
        whitespace = re.search(r"[ \t]", before)
        assert whitespace is not None
        position = whitespace.start()
        replacement = "\t" if before[position] == " " else " "
        page.locator("#editor-text").fill(before[:position] + replacement + before[position + 1:])
        if "mixed" in page.locator("#editor-line-endings option").first.inner_text():
            page.locator("#editor-line-endings").select_option("crlf")
        page.locator("#editor-apply").click()
        fixed = download(page)
        assert len(fixed) == len(data)
        page.locator("#editor-undo").click()
        download(page, data)
        page.locator("#editor-text").fill(before + "\n; editor regression\n")
        page.locator("#editor-apply").click()
        resized = download(page)
        assert len(resized) > len(data)
        pe_before = PeFile(path)
        with tempfile.TemporaryDirectory(prefix="petz-editor-check-") as directory:
            candidate = Path(directory) / f"edited.{extension}"
            candidate.write_bytes(resized)
            pe_after = PeFile(candidate)
        old_resources, new_resources = pe_before.resources, pe_after.resources
        assert len(old_resources) == len(new_resources)
        changed = 0
        for old, new in zip(old_resources, new_resources):
            assert (old.kind, old.name, old.language) == (new.kind, new.name, new.language)
            if pe_before.data[old.offset:old.offset + old.size] != pe_after.data[new.offset:new.offset + new.size]:
                assert old.kind == "LNZ"
                changed += 1
        assert changed == 1
        pe_offset = struct.unpack_from("<I", data, 60)[0]
        assert struct.unpack_from("<H", resized, pe_offset + 6)[0] == struct.unpack_from("<H", data, pe_offset + 6)[0] + 1
        page.locator("#editor-undo").click()
        download(page, data)
        page.locator("#editor-redo").click()
        download(page, resized)
        page.locator("#editor-reset").click()
        download(page, data)
        print(f"PASS {extension}: resources, same-width no-growth edit, append-only resize, exact undo/redo/reset exports")

    # Exercise the real UI's default 256-step threshold, not a reduced test budget.
    upload(page, pet_copy(source, b"x"))
    page.evaluate("""async () => {
        const textarea = document.getElementById('editor-text'), apply = document.getElementById('editor-apply');
        for (let index = 0; index < 257; index++) {
            textarea.value = index % 2 ? 'x' : 'y';
            textarea.dispatchEvent(new Event('input'));
            apply.click();
            if (index % 16 === 0) await new Promise(resolve => setTimeout(resolve, 0));
        }
    }""")
    expect(page.locator("#editor-history")).to_contain_text("Undo 256 | Redo 0")
    expect(page.locator("#editor-history")).to_contain_text("1 undo steps discarded")
    expect(page.locator("#editor-notice")).to_contain_text("History limit: 1")
    page.locator("#editor-reset").click()
    download(page, pet_copy(source, b"x"))
    print("PASS visible 256/257-step eviction boundary and exact original reset after eviction")

    for width in [1600, 1024, 390]:
        page.set_viewport_size({"width": width, "height": 1000})
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Horizontal page overflow at {width}px"
        expect(page.locator("#editor-file")).to_be_visible()
        assert page.locator("#editor-text").bounding_box()["width"] > 200
    assert not errors, errors
    assert all(method == "GET" and url.startswith(URL + "/") for method, url in requests), requests
    assert page.evaluate("() => [JSON.stringify(localStorage), JSON.stringify(sessionStorage)]") == original_storage
    assert page.evaluate("async () => await indexedDB.databases()") == original_databases
    assert hashlib.sha256(SAMPLE.read_bytes()).hexdigest() == SOURCE_HASH
    for path, digest in breed_hashes.items():
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
    assert dialogs, "Confirmation paths were not exercised"
    print("PASS responsive layout, no page errors/uploads/external requests/storage changes, original hashes unchanged")
    context.close()
    browser.close()
