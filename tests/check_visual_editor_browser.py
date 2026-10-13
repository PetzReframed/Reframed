"""Visual editing in Edge: renderer, controls and exported numeric byte changes."""

import hashlib
import re
import struct
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "local" / "pet-samples" / "Chip.pet"
URL = "http://127.0.0.1:8000"


def exported(page) -> bytes:
    page.locator("#editor-export-ack").check()
    with page.expect_download() as event:
        page.locator("#editor-export").click()
    result = event.value
    data = Path(result.path()).read_bytes()
    result.delete()
    return data


def patch_number(source: bytes, section: bytes, row: int, column: int, value: int) -> bytes:
    start, end = 5998, source.index(b"\0", 5998)
    adult = source[start:end]
    heading = re.search(rb"(?im)^\[" + re.escape(section) + rb"\][ \t]*\r?$", adult)
    assert heading is not None
    entries = []
    for match in re.finditer(rb"[^\r\n]+", adult[heading.end():]):
        line = match[0].split(b";")[0]
        if line.strip().startswith(b"["):
            break
        if line.strip():
            entries.append((heading.end() + match.start(), list(re.finditer(rb"[-+]?(?:\d+(?:\.\d*)?|\.\d+)", line))))
    offset, tokens = entries[row]
    token = tokens[column]
    updated = adult[:offset + token.start()] + str(value).encode("ascii") + adult[offset + token.end():]
    result = bytearray(source[:start] + updated + source[end:])
    marker = result.index(b"PFMAGICPETZIII\0")
    struct.pack_into("<H", result, 798, sum(result[816:marker]) & 65535)
    struct.pack_into("<H", result, 796, 0)
    struct.pack_into("<H", result, 796, sum(result[:816]) & 65535)
    return bytes(result)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(accept_downloads=True, viewport={"width": 1500, "height": 1000})
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append((request.method, request.url, request.post_data)))
    page.on("dialog", lambda dialog: dialog.accept())
    response = page.goto(f"{URL}/editor")
    assert response.status == 200
    assert not page.locator("#editor-advanced").evaluate("(el) => el.open")
    source = SAMPLE.read_bytes()
    digest = hashlib.sha256(source).hexdigest()
    page.locator("#editor-file").set_input_files(str(SAMPLE))
    expect(page.locator("#editor-status")).to_contain_text("Opened Chip.pet")
    expect(page.locator("#visual-load")).to_be_disabled()
    assert not any(method == "POST" for method, _, _ in requests)
    page.locator("#visual-consent").check()
    page.locator("#visual-load").click()
    expect(page.locator("#visual-status")).to_contain_text("parts. Click the pet", timeout=120000)
    expect(page.locator("#visual-error")).to_be_hidden()
    assert page.locator("#visual-palette button").count() == 256
    assert page.locator("#visual-parts option").count() >= 67
    opaque = page.locator("#visual-canvas").evaluate("""canvas => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        let count = 0;
        for (let index = 3; index < data.length; index += 4) if (data[index] > 200) count++;
        return count;
    }""")
    assert opaque > 10000, f"No substantial rendered pet: {opaque} opaque pixels"
    print("PASS visual-first layout, explicit preview consent, rendered pet and complete native palette")

    result = page.evaluate("""async () => {
        const {inspectLnzFields, changeLnzNumber} = await import('/lnz-fields.js');
        const {encodeLnzText, decodeLnzText} = await import('/lnz-text.js');
        const source = encodeLnzText('; private\\r\\n[Ballz Info]\\r\\n+12, 2 0 0 0 -4 0 -1 ; keep\\r\\n[Ball Size Override]\\n0 7\\n');
        const fields = inspectLnzFields(source);
        const edited = changeLnzNumber(source, fields.ballToken(0, 'color'), 130);
        if (decodeLnzText(edited) !== decodeLnzText(source).replace('+12', '130')) throw new Error('Token preservation');
        if (fields.ballToken(0, 'size').value !== 7) throw new Error('Size override not respected');
        for (const bad of ['[Ballz Info]\\n#1\\n1 2', '[Ballz Info]\\n1\\n[Ballz Info]\\n2']) {
            let rejected = false;
            try { inspectLnzFields(encodeLnzText(bad)); } catch { rejected = true; }
            if (!rejected) throw new Error('Ambiguous fields accepted');
        }
        for (const bad of [NaN, 1.5, 2147483648]) {
            let rejected = false;
            try { changeLnzNumber(source, fields.ballToken(0, 'color'), bad); } catch { rejected = true; }
            if (!rejected) throw new Error('Invalid numeric edit accepted');
        }
        return 'PASS exact numeric tokens, comments/newlines, size overrides, ambiguity and integer guards';
    }""")
    print(result)
    page.locator("#visual-parts").select_option("0")
    old_color = int(page.locator("#visual-color").input_value())
    color = 130 if old_color != 130 else 120
    page.locator(f'#visual-palette button[data-color="{color}"]').click()
    expect(page.locator("#editor-history")).to_contain_text("Undo 1 | Redo 0", timeout=120000)
    expect(page.locator("#visual-error")).to_be_hidden()
    expected = patch_number(source, b"Ballz Info", 0, 0, color)
    assert exported(page) == expected
    page.locator("#editor-undo").click()
    assert exported(page) == source
    expect(page.locator("#visual-status")).to_contain_text("parts. Click the pet", timeout=120000)
    expect(page.locator("#visual-color")).to_have_value(str(old_color))
    page.locator("#editor-redo").click()
    expect(page.locator("#visual-status")).to_contain_text("parts. Click the pet", timeout=120000)
    assert exported(page) == expected
    print("PASS palette change updates the rendered model, exact exported token/checksums and undo/redo")

    size = int(page.locator("#visual-size").input_value()) + 2
    page.locator("#visual-size").fill(str(size))
    page.locator("#visual-size").press("Tab")
    expect(page.locator("#editor-history")).to_contain_text("Undo 2 | Redo 0", timeout=120000)
    expected = patch_number(expected, b"Ballz Info", 0, 5, size)
    assert exported(page) == expected
    page.locator("#visual-texture").select_option("-1")
    expect(page.locator("#editor-history")).to_contain_text("Undo 3 | Redo 0", timeout=120000)
    expected = patch_number(expected, b"Ballz Info", 0, 7, -1)
    assert exported(page) == expected
    head = int(page.locator("#visual-head").input_value()) + 5
    page.locator("#visual-head").fill(str(head))
    page.locator("#visual-head").dispatch_event("change")
    expect(page.locator("#editor-history")).to_contain_text("Undo 4 | Redo 0", timeout=120000)
    expected = patch_number(expected, b"Head Enlargement", 0, 0, head)
    assert exported(page) == expected
    print("PASS size, texture and head-proportion changes each produce a preview-checked byte transaction")

    page.locator("#visual-angle").fill("45")
    page.locator("#visual-angle").dispatch_event("input")
    page.locator("#visual-frame").fill("1")
    page.locator("#visual-frame").dispatch_event("input")
    point = page.locator("#visual-canvas").evaluate("""canvas => {
        const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
        for (let y = 300; y < 450; y++) for (let x = 250; x < 650; x++) {
            const offset = (y * canvas.width + x) * 4;
            if (data[offset + 3] === 255 && data[offset] !== 233)
                return {x: x * canvas.clientWidth / canvas.width, y: y * canvas.clientHeight / canvas.height};
        }
        throw new Error('No pickable pet pixels');
    }""")
    page.locator("#visual-canvas").click(position=point)
    expect(page.locator("#visual-part-name")).to_contain_text("part")
    assert not page.locator("#visual-color").is_disabled()
    history = page.locator("#editor-history").inner_text()
    page.locator("#visual-size").fill("2147483648")
    page.locator("#visual-size").press("Tab")
    expect(page.locator("#visual-error")).to_be_visible()
    assert page.locator("#editor-history").inner_text() == history
    assert exported(page) == expected
    page.locator("#editor-reset").click()
    assert exported(page) == source
    expect(page.locator("#visual-status")).to_contain_text("parts. Click the pet", timeout=120000)
    page.locator("#visual-consent").uncheck()
    expect(page.locator("#visual-color")).to_be_disabled()
    expect(page.locator("#visual-load")).to_be_disabled()
    print("PASS camera/pose/picking, invalid visual edit rollback, original reset and preview revocation")

    for width in [1500, 1024, 390]:
        page.set_viewport_size({"width": width, "height": 1000})
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Page overflow at {width}"
    assert not errors, errors
    posts = [(url, body) for method, url, body in requests if method == "POST"]
    assert posts and all(url.startswith(URL + "/api/individual-preview/") for url, _ in posts)
    assert all(url.startswith(URL + "/") for _, url, _ in requests)
    assert hashlib.sha256(SAMPLE.read_bytes()).hexdigest() == digest
    print(f"PASS responsive studio, {len(posts)} consented LNZ-only requests, no external requests or original writes")
    context.close()
    browser.close()
