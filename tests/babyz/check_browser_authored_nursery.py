"""Exercise Babyz pickup, landing, window persistence and save export over HTTP."""

import argparse
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from threading import Thread
from types import SimpleNamespace

from deploy.server import GameServer, load_babyz_nursery, production_handler
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for
from server.petz.textures import png_image
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.nursery_browser import image_source, save_copy_panel, saved_baby_identity, saved_body_parts


def authored_save():
    header = bytearray(0x435)
    header[2:7] = b"Baby\0"
    body = b"pfmagic1\0authored history\0"
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body))
    struct.pack_into("<i", header, 0x431, 3)
    struct.pack_into("<H", header, 0x31c, sum(header))
    # One red pixel, in a bottom-up 24-bit DIB with a padded scanline.
    dib = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + b"\0\0\xff\0"
    portrait = struct.pack("<I", len(dib)) + dib
    return bytes(header) + body + b"pfmagic2\0" + portrait * 2


def check_renamed_download(page):
    from playwright.sync_api import expect
    original = authored_save()
    page.get_by_text("Export a renamed .baby file", exact=True).click()
    file = page.get_by_label("Local baby file")
    file.set_input_files({"name": "Sample.baby", "mimeType": "application/octet-stream", "buffer": original})
    name = page.get_by_label("Baby name")
    export = page.get_by_role("button", name="Download renamed copy")
    status = page.locator("#baby-save-copy output")
    expect(name).to_have_value("Baby")
    name.fill("Renée")
    with page.expect_download() as pending:
        export.click()
    download = pending.value
    assert download.suggested_filename == "renamed-Sample.baby"
    renamed = download.path().read_bytes()
    assert saved_baby_identity(renamed) == ("Renée", 3)
    assert saved_body_parts(renamed) == saved_body_parts(original)
    assert renamed[0x31e:] == original[0x31e:]
    # Leave the valid header and body intact, but truncate the second portrait.
    file.set_input_files({"name": "Truncated.baby", "mimeType": "application/octet-stream", "buffer": renamed[:-1]})
    expect(status).to_have_text("Invalid Babyz body checksum or portrait framing.")
    expect(name).to_have_value("")
    expect(name).to_be_disabled()
    expect(export).to_be_disabled()
    file.set_input_files({"name": download.suggested_filename, "mimeType": "application/octet-stream", "buffer": renamed})
    expect(name).to_have_value("Renée")
    expect(export).to_be_enabled()
    expect(status).to_be_empty()


def open_nursery_with_backdrop(page, url):
    """Validate the bytes of the PNG response Chromium used to decode the backdrop."""
    images = {}

    def capture(response):
        if response.request.resource_type == "image" and response.url.startswith(url + "assets/"):
            images[response.url] = response

    page.on("response", capture)
    try:
        document = page.goto(url, wait_until="load")
        assert document is not None and document.ok and document.url == url
        assert document.headers.get("content-security-policy")
        backdrop = page.locator("img.backdrop")
        source = backdrop.evaluate("""async img => {
          await img.decode();
          if (img.naturalWidth !== Number(img.getAttribute('width')) ||
              img.naturalHeight !== Number(img.getAttribute('height'))) {
            throw Error('Decoded backdrop dimensions differ from the room geometry');
          }
          return img.currentSrc;
        }""")
        response = images[source]
        assert response.ok and response.headers["content-type"].split(";")[0] == "image/png"
        digest = sha256(response.body()).hexdigest()
        assert source == f"{url}assets/{digest}.png"
        assert response.headers["etag"] == f'"{digest}"'
        return backdrop
    finally:
        page.remove_listener("response", capture)


def check_input(browser, url, touch):
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 360}, has_touch=touch, is_mobile=touch)
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        if touch:
            page.add_init_script("""
              window.inputTrace = [];
              for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'click', 'change']) {
                document.addEventListener(type, e => window.inputTrace.push([
                  type, e.clientX, e.clientY, e.target.tagName, e.target.id,
                  e.target.dataset.nurseryWindow, e.target.checked, e.target.disabled
                ]), true);
              }
            """)
        backdrop = open_nursery_with_backdrop(page, url)
        pixels = backdrop.evaluate("""img => {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return Array.from(ctx.getImageData(0, 0, 2, 1).data);
        }""")
        assert pixels == [12, 34, 56, 255, 210, 43, 65, 255], pixels
        assert page.evaluate("window.crossOriginIsolated")
        pose = page.locator("#room-entry-pose")
        left = page.get_by_role("checkbox", name="Left window")
        right = page.get_by_role("checkbox", name="Right window")
        expect(left).not_to_be_checked()
        expect(right).not_to_be_checked()
        if touch:
            cdp = context.new_cdp_session(page)

            def send(kind, points):
                cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

            send("touchStart", [{"x": 60, "y": 110}])
        else:
            page.mouse.move(60, 110)
            page.mouse.down()
        expect(pose).to_have_attribute("data-held", "true")
        expect(left).to_be_disabled()
        expect(right).to_be_disabled()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        if touch:
            send("touchMove", [{"x": 120, "y": 25}])
        else:
            page.mouse.move(120, 25)
        expect(pose).to_have_attribute("transform", "translate(120 25)")
        if touch:
            send("touchEnd", [])
        else:
            page.mouse.up()
        expect(pose).not_to_have_attribute("data-held", "true")
        # At this height the ten updates move landing ball 70 (local y=5) to floor+25.
        expect(pose).to_have_attribute("transform", "translate(120 120)")
        expect(left).to_be_enabled()
        expect(right).to_be_enabled()
        window = right if touch else left
        other = left if touch else right
        if touch:
            window.tap()
        else:
            window.press("Space")
        expect(window).to_be_checked()
        page.reload()
        expect(window).to_be_checked()
        expect(other).not_to_be_checked()
        if touch:
            window.tap()
        else:
            window.press("Space")
        expect(window).not_to_be_checked()
        page.reload()
        expect(window).not_to_be_checked()
        expect(other).not_to_be_checked()
        if not touch:
            check_renamed_download(page)
        assert not errors, errors
    except Exception:
        if touch:
            print(page.evaluate("""() => ({events: window.inputTrace, scale: visualViewport.scale,
              offset: [visualViewport.offsetLeft, visualViewport.offsetTop], scroll: [scrollX, scrollY]})"""))
        raise
    finally:
        context.close()


@contextmanager
def authored_nursery_server():
    root = Path(__file__).resolve().parents[2]
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        page = (root / "tests/babyz/fixtures/nursery.html").read_text(encoding="utf-8")
        png = png_image(2, 1, bytes([0, 1]), ["#0c2238", "#d22b41"])
        backdrop = f'<img class="backdrop" width="2" height="1" style="position:absolute;pointer-events:none" src="{image_source(png)}" alt="Nursery">'
        page = page.replace("<!-- authored backdrop -->", backdrop)
        playback = (root / "web/babyz/entry-playback.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- inline playback -->", f'<script type="module">{playback}</script>')
        mobile = (root / "web/babyz/mobile.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- mobile playback -->", f'<script type="module">{mobile}</script>')
        picker = (root / "tools/babyz/picture_frame.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- picture picker -->", f'<script type="module">{picker}</script>')
        windows = (root / "web/babyz/window-state.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- window state -->", f'<script type="module">{windows}</script>')
        write_hosted_nursery(page.replace("<!-- save panel -->", save_copy_panel()), route)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        base = handler_for(store, runtime_config={}, web_root=route,
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def check_picture(browser, url):
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        page.goto(url)
        choose = page.get_by_role("button", name="Choose a picture")
        canvas = page.locator("#chosen-picture-19")
        expect(canvas).to_be_hidden()
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(choose).to_be_disabled()
        page.mouse.up()
        expect(choose).to_be_enabled()
        # A two-color 8-bit BMP with one red pixel and a padded scanline.
        dib = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 8, 0, 4, 0, 0, 2, 0)
        bmp = struct.pack("<2sIHHI", b"BM", 66, 0, 0, 62) + dib + bytes.fromhex("00000000 0000ff00 01000000")
        with page.expect_file_chooser() as selection:
            choose.click()
        selection.value.set_files({"name": "red.bmp", "mimeType": "image/bmp", "buffer": bmp})
        for visit in range(2):
            if visit:
                page.reload()
            expect(canvas).to_be_visible()
            colors = canvas.evaluate("""el => [0, 5, 7].map(x =>
              Array.from(el.getContext("2d").getImageData(x, 7, 1, 1).data))""")
            assert colors == [[52, 86, 120, 255], [171, 205, 239, 255], [255, 0, 0, 255]], colors
    finally:
        context.close()


def check_mobile(browser, url):
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        mobile = page.get_by_role("button", name="Spin the mobile")
        visible = page.locator("[data-mobile-frame]:not([hidden])")
        page.evaluate("""() => {
          window.spinSounds = 0;
          document.addEventListener('babyz-mobile-spin', () => window.spinSounds++);
        }""")
        expect(visible).to_have_id("rest")
        mobile.press("Space")
        expect(visible).to_have_id("turn1")
        mobile.press("Space")
        assert page.evaluate("window.spinSounds") == 1
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(page.locator("#room-entry-pose")).to_have_attribute("data-held", "true")
        expect(mobile).to_be_disabled()
        for frame in ["turn2", "turn1", "turn2", "rest"]:
            page.clock.run_for(30)
            expect(visible).to_have_id(frame)
        assert page.evaluate("window.spinSounds") == 1
        expect(mobile).to_be_disabled()
        page.mouse.up()
        expect(mobile).to_be_enabled()
        mobile.press("Space")
        expect(visible).to_have_id("turn1")
        assert page.evaluate("window.spinSounds") == 2
    finally:
        context.close()


def check_landing(browser, url):
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        page.evaluate("""() => {
          window.landingCues = [];
          document.addEventListener('babyz-held-cue-24', event => window.landingCues.push(event.detail.group));
        }""")
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        page.clock.run_for(29)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.clock.run_for(31)
        expect(pose).to_have_attribute("data-held", "true")
        assert page.evaluate("window.landingCues") == []
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        expect(pose).to_have_attribute("transform", "translate(60 110)")
        page.clock.run_for(90)
        expect(pose).to_have_attribute("href", "#landing-1")
        assert page.evaluate("window.landingCues") == ["diaper"]
    finally:
        context.close()


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--mobile-only", action="store_true", help="Check mobile playback across baby pickup and release")
    group.add_argument("--landing-only", action="store_true", help="Check landing completion and interruption by a second pickup")
    group.add_argument("--picture-only", action="store_true", help="Choose an indexed BMP and restore its frame on reload")
    group.add_argument("--save-only", action="store_true", help="Export, reject a damaged copy and reopen a valid save")
    args = parser.parse_args()
    with authored_nursery_server() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--disable-gpu"])
        try:
            full = not (args.mobile_only or args.landing_only or args.picture_only or args.save_only)
            if args.save_only:
                page = browser.new_page()
                page.goto(url)
                check_renamed_download(page)
            if full or args.mobile_only:
                check_mobile(browser, url)
            if full or args.landing_only:
                check_landing(browser, url)
            if full or args.picture_only:
                check_picture(browser, url)
            if full:
                for touch in (False, True):
                    check_input(browser, url, touch)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
