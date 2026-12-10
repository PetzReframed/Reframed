"""Exercise Babyz pickup, landing, window persistence, save export, storage and backup over HTTP."""

import argparse
from base64 import b64decode
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from threading import Thread
from types import SimpleNamespace
from zipfile import ZipFile

from deploy.server import GameServer, load_babyz_nursery, production_handler
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for
from server.petz.textures import png_image
from tools.babyz.care_fields import read_care_fields
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.nursery_browser import image_source, save_copy_panel, saved_baby_identity, saved_body_parts, storage_panel
from tools.babyz.page_modules import ROOM_MODULES, import_map
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

# One red pixel, in a bottom-up 24-bit DIB with a padded scanline.
PORTRAIT = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + b"\0\0\xff\0"


def authored_save():
    header = bytearray(0x435)
    header[2:7] = b"Baby\0"
    body = b"pfmagic1\0authored history\0"
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body))
    struct.pack_into("<i", header, 0x431, 3)
    struct.pack_into("<H", header, 0x31c, sum(header))
    portrait = struct.pack("<I", len(PORTRAIT)) + PORTRAIT
    return bytes(header) + body + b"pfmagic2\0" + portrait * 2


def authored_kept_save():
    """The baby the page keeps: a body laid out as PetzInfoPOD::StreamOut writes it (babyz/feeding.md), counted here
    without the care-field tool: the marker, 74 packed bytes, a 0x960-byte block and the nine brain values."""
    header = bytearray(0x435)
    header[2:12] = b"Kept baby\0"
    struct.pack_into("<i", header, 0x431, 2)
    body = (b"pfmagic1\0" + bytes(range(74)) + bytes(0x960) + struct.pack("<9i", 99, 47, 50, 3, 4, 5, 6, 7, 12)
            + b"authored history\0")
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
    return bytes(header) + body + b"pfmagic2\0" + struct.pack("<I", len(PORTRAIT)) + PORTRAIT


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
        page.evaluate("""() => {
          window.resumes = 0;
          document.addEventListener('babyz-resume-after-held', () => window.resumes++);
        }""")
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
        # The floor test after the descent starts action 20, and the completed landing resumes the planner. Polled with
        # page.evaluate: wait_for_function compiles its condition in the page, which the page's script policy refuses.
        for _ in range(100):
            if page.evaluate("window.resumes") == 1:
                break
            page.wait_for_timeout(50)
        assert page.evaluate("window.resumes") == 1, page.evaluate("window.resumes")
        expect(pose).to_have_attribute("href", "#landing-1")
        expect(pose).to_have_attribute("transform", "translate(120 120)")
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
        page = page.replace("<!-- page modules -->", import_map(ROOM_MODULES))
        page = page.replace("<!-- storage panel -->", storage_panel("Nursery", authored_kept_save()))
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


def kitchen_frame(frame_id, fill, *, pickup="held-reference-", states=None, sound=None):
    """An authored frame whose ball 70 lies 5 below its center and whose suckle ball 10 above it."""
    extra = f' data-states="{states}"' if states else ""
    extra += f' data-sound="{sound}"' if sound else ""
    return (f'<g id="{frame_id}" data-hit-balls="[[81,0,0,12]]" data-grab-center="0,0" data-hold-center="0,0" '
            f'data-landing-ball="0,5" data-frame-height="24" data-suckle-ball="0,-10" '
            f'data-pickup-sequence="{pickup}"{extra}><circle r="12" fill="{fill}"/></g>')


@contextmanager
def authored_kitchen_server():
    """An authored Kitchen: the chair's seat at (150, 100), two frames of each high chair action, a bottle whose ball 3
    lies at (4, -6) from the hand, and a refrigerator at (190, 5)-(260, 75) with six slots and a jar in slot 2, served
    through the production handler as the Nursery is."""
    root = Path(__file__).resolve().parents[2]
    frames = [kitchen_frame("entry-reference-0", "teal"), kitchen_frame("held-reference-0", "purple"),
              kitchen_frame("landing-0", "navy"), kitchen_frame("landing-1", "green"),
              kitchen_frame("chair-drop-0", "olive", pickup="chair-lift-", states="6,42"),
              kitchen_frame("chair-drop-1", "maroon", pickup="chair-lift-"),
              kitchen_frame("chair-sit-0", "orange", pickup="chair-lift-", states="42,42"),
              kitchen_frame("chair-sit-1", "brown", pickup="chair-lift-"),
              kitchen_frame("suckle-start-0", "pink", states="42,16"),
              kitchen_frame("suckle-a-0", "silver", states="16,16"),
              kitchen_frame("suckle-a-1", "gold", sound="2395,2396"),
              kitchen_frame("suckle-b-0", "lime", states="16,16"),
              kitchen_frame("suckle-end-0", "coral", pickup="chair-lift-", states="16,42"),
              kitchen_frame("chair-lift-0", "plum", states="42,6")]
    scripts = "".join(f'<script type="module">{(root / "web/babyz" / name).read_text(encoding="utf-8")}</script>'
                      for name in ("entry-playback.mjs", "milk-bottle.mjs", "meals.mjs", "kitchen-fridge.mjs"))
    # The jar's away frames stand on the bottom of each slot's row, frame 1 in the first row and 2 in the second.
    places = [[1, 113, -75], [1, 128, -75], [1, 141, -75], [2, 113, -42], [2, 128, -42], [2, 141, -42]]
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored Kitchen feeding fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: 320px; touch-action: none }}
  .scene svg {{ display: block; width: 320px; height: 160px }}
  .scene .movable-toy, .scene .fridge-contents {{ position: absolute; inset: 0; pointer-events: none }}
</style>
<div class="scene" data-chair-sit="150,100">
  <svg viewBox="0 0 320 160" aria-label="Kitchen"><rect width="320" height="160" fill="beige"/>
    <defs>{"".join(frames)}</defs>
    <g data-fridge-shown="shut"><rect x="190" y="5" width="70" height="70" fill="tan"/>
      <circle cx="230" cy="30" r="3" fill="red"/></g>
    <g data-fridge-shown="open" display="none"><rect x="190" y="5" width="70" height="70" fill="white"/></g>
    <use id="room-entry-pose" href="#entry-reference-0" transform="translate(60 110)" data-floor-cell="320"
         data-room-floors="100"/></svg>
  <svg class="fridge-contents" id="kitchen-fridge" viewBox="0 0 320 160" data-open="false"
       data-container="190,5,260,75" data-opening="208,5,260,75" data-closing="190,5,200,75;250,5,260,75"
       data-slots="210,10,224,35;225,10,239,35;240,10,250,35;210,40,224,70;225,40,239,70;240,40,250,70">
    <g data-fridge-shown="open" display="none">
      <g data-stored="banana-food-jar" data-slot="2" data-food="banana-food-jar"
         data-places="{json.dumps(places, separators=(",", ":"))}" transform="translate(141 -75)">
        <rect data-away-frame="1" x="100" y="100" width="8" height="10" fill="gold"/>
        <rect data-away-frame="2" display="none" x="100" y="100" width="8" height="12" fill="gold"/></g></g></svg>
  <svg class="movable-toy" viewBox="0 0 320 160"><g id="milk-bottle" role="img" aria-label="Milk Bottle"
       data-hold-ball="0,0" data-nipple-ball="4,-6" data-flavor="5" data-medicine="-1" transform="translate(250 120)">
    <rect x="-8" y="-10" width="16" height="20" fill="none" pointer-events="all"/>
    <g data-bottle-pose="whole"><circle r="6" fill="white"/><circle cx="4" cy="-6" r="2" fill="orange"/></g>
    <g data-bottle-pose="suckled" display="none"><circle r="6" fill="white"/></g></g></svg>
  <svg class="movable-toy" viewBox="0 0 320 160"><g id="banana-food-jar" role="img" aria-label="Banana Food Jar"
       data-hold-magic="300,300" data-flavor="0" display="none" transform="translate(0 0)">
    <rect x="290" y="290" width="16" height="16" fill="none" pointer-events="all"/>
    <rect data-food-frame="grabbed" display="none" x="290" y="285" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="grabbed" display="none" x="291" y="285" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="dropped" display="none" x="290" y="288" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="resting" display="none" x="290" y="290" width="16" height="16" fill="gold"/></g></svg>
</div>
<output id="baby-touch"></output>
<output id="baby-care" data-fullness="50" data-fatness="50" data-last-meal-time="0"></output>
<svg id="baby-pose" width="0" height="0"><g data-frame="0"></g></svg>
<label>Frame <input id="pose-frame" type="range" min="0" max="0" value="0"></label>
<output id="pose-number">0</output>
<button id="pose-play">Play entry</button>
{scripts}
</html>
"""
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        write_hosted_nursery(page, route)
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


def check_kitchen(browser, url):
    """Seat the baby in the high chair, feed it from the bottle, take the bottle away and lift the baby out."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose, bottle, care = page.locator("#room-entry-pose"), page.locator("#milk-bottle"), page.locator("#baby-care")
        whole = page.locator('[data-bottle-pose="whole"]')
        page.evaluate("""() => {
          window.feeding = [];
          for (const type of ['babyz-resume-after-held', 'babyz-milk-bottle-pickup', 'babyz-suckle-start',
                              'babyz-script-sound', 'babyz-meal', 'babyz-care-fields', 'babyz-suckle-end',
                              'babyz-milk-bottle-drop']) {
            document.addEventListener(type, event => window.feeding.push([type, event.detail ?? null]), true);
          }
          // Word 0 feeds fatness at the Milk Bottle's chance and keeps action 62.
          Math.random = () => 0;
        }""")
        expect(care).to_have_text("Fullness: 50")
        # The baby's draw point (150, 60) lies within the seat's region, so the release seats it.
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(150, 60)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#chair-drop-0")
        expect(pose).to_have_attribute("transform", "translate(150 60)")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-drop-1")
        # The update that finds action 435 finished starts action 433 with ball 70 on the seat.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-sit-0")
        expect(pose).to_have_attribute("transform", "translate(150 95)")
        # The hand takes the bottle and holds its ball 3 on the suckle ball at (150, 85).
        page.mouse.move(250, 120)
        page.mouse.down()
        expect(bottle).to_have_attribute("data-held", "true")
        page.mouse.move(146, 91)
        expect(bottle).to_have_attribute("transform", "translate(146 91)")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#chair-sit-1")
        # The fourth update of state 25 hands the baby to the suckle state, which hides ball 3.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-start-0")
        expect(whole).to_have_attribute("display", "none")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#suckle-a-1")
        # The first completed action is a meal, which the page shows and hands to the storage.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-a-0")
        expect(care).to_have_text("Fullness: 54")
        meal_time = int((start + timedelta(minutes=1)).timestamp())
        kept = [detail for kind, detail in page.evaluate("window.feeding") if kind == "babyz-care-fields"]
        assert kept == [{"fullness": 54, "fatness": 51, "lastMealTime": meal_time}], kept
        # Taken away, the bottle ends the suckle state: the rest of action 62, the transition, then action 433.
        page.mouse.move(300, 150)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-a-1")
        expect(whole).not_to_have_attribute("display", "none")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-end-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-sit-0")
        page.mouse.up()
        expect(bottle).not_to_have_attribute("data-held", "true")
        kinds = [kind for kind, _ in page.evaluate("window.feeding")]
        assert kinds == ["babyz-resume-after-held", "babyz-milk-bottle-pickup", "babyz-suckle-start",
                         "babyz-script-sound", "babyz-meal", "babyz-care-fields", "babyz-suckle-end",
                         "babyz-script-sound", "babyz-milk-bottle-drop"], kinds
        assert page.evaluate("window.feeding")[0][1] == {"goal": "highchair"}
        # Lifted out with action 442 and released on the floor away from the chair, the baby lands.
        page.mouse.move(150, 95)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#chair-lift-0")
        page.mouse.move(40, 95)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        assert not errors, errors
    finally:
        context.close()


def check_fridge(browser, url):
    """Open the refrigerator, take the jar out of its slot, set it down on the floor, put it back into another slot
    with a gentle release and shut the door."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        fridge, jar = page.locator("#kitchen-fridge"), page.locator("#banana-food-jar")
        stored = page.locator('[data-stored="banana-food-jar"]')
        shut, contents = page.locator('svg > g[data-fridge-shown="shut"]'), page.locator("#kitchen-fridge > g")
        page.evaluate("""() => {
          window.fridge = [];
          for (const type of ['babyz-fridge-door', 'babyz-fridge-food-pickup', 'babyz-fridge-food-drop']) {
            document.addEventListener(type, event => window.fridge.push([type, event.detail]), true);
          }
        }""")
        # Shut, the door opens only from its opening region, which starts at x 208.
        page.mouse.click(200, 40)
        expect(fridge).to_have_attribute("data-open", "false")
        page.mouse.click(230, 40)
        expect(fridge).to_have_attribute("data-open", "true")
        expect(contents).not_to_have_attribute("display", "none")
        expect(shut).to_have_attribute("display", "none")
        # A press on the jar's slot puts the jar in the hand at its hold magic, (300, 300).
        page.mouse.move(245, 30)
        page.mouse.down()
        expect(jar).to_have_attribute("data-held", "true")
        expect(jar).to_have_attribute("transform", "translate(-55 -270)")
        expect(stored).to_have_attribute("display", "none")
        # A gentle release over the floor at y 100 sets the jar down there, and it ends on its resting frame.
        page.mouse.move(120, 60)
        page.wait_for_timeout(50)
        page.mouse.move(121, 60)
        page.mouse.up()
        expect(jar).not_to_have_attribute("data-held", "true")
        expect(jar).to_have_attribute("transform", "translate(-179 -205)")
        expect(page.locator('#banana-food-jar [data-food-frame="resting"]')).not_to_have_attribute("display", "none")
        # Taken from the floor and released gently over the empty slot 4, the jar goes back into the refrigerator.
        page.mouse.move(119, 93)
        page.mouse.down()
        expect(jar).to_have_attribute("data-held", "true")
        page.mouse.move(230, 60)
        page.wait_for_timeout(50)
        page.mouse.move(231, 60)
        page.mouse.up()
        expect(jar).to_have_attribute("display", "none")
        expect(stored).to_have_attribute("data-slot", "4")
        expect(stored).to_have_attribute("transform", "translate(128 -42)")
        expect(stored).not_to_have_attribute("display", "none")
        expect(stored.locator('[data-away-frame="2"]')).not_to_have_attribute("display", "none")
        # A press on the open door's right strip shuts it.
        page.mouse.click(255, 40)
        expect(fridge).to_have_attribute("data-open", "false")
        expect(contents).to_have_attribute("display", "none")
        events = page.evaluate("window.fridge")
        assert [kind for kind, _ in events] == [
            "babyz-fridge-door", "babyz-fridge-food-pickup", "babyz-fridge-food-drop", "babyz-fridge-food-pickup",
            "babyz-fridge-food-drop", "babyz-fridge-door"], events
        assert [detail for _, detail in events][:2] == [{"open": True}, {"food": "banana-food-jar"}], events
        assert not errors, errors
    finally:
        context.close()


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
          window.resumes = 0;
          document.addEventListener('babyz-held-cue-24', event => window.landingCues.push(event.detail.group));
          document.addEventListener('babyz-resume-after-held', () => window.resumes++);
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
        assert page.evaluate("window.resumes") == 0
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        expect(pose).to_have_attribute("transform", "translate(60 110)")
        # The update after the final landing frame enters BabyStateGimmeSpace and resumes the planner once.
        page.clock.run_for(29)
        assert page.evaluate("window.resumes") == 0
        page.clock.run_for(1)
        assert page.evaluate("window.resumes") == 1
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#landing-1")
        assert page.evaluate("window.landingCues") == ["diaper"]
        assert page.evaluate("window.resumes") == 1
    finally:
        context.close()


def check_elevated_release(browser, url):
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
          // A second pickup frame and a two-frame action 19, copied from the authored held frame.
          const held = document.getElementById('held-reference-0');
          for (const [id, fill] of [['held-reference-1', 'orange'], ['held-still-0', 'olive'], ['held-still-1', 'maroon']]) {
            const frame = held.cloneNode(true);
            frame.id = id;
            frame.firstElementChild.setAttribute('fill', fill);
            held.parentNode.append(frame);
          }
          window.resumes = 0;
          document.addEventListener('babyz-resume-after-held', () => window.resumes++);
        }""")
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(120, 25)
        expect(pose).to_have_attribute("transform", "translate(120 25)")
        page.mouse.up()
        # The rest of the pickup action plays first, then action 19 repeats during the ten-update descent.
        for frame in ("held-reference-1", "held-still-0", "held-still-1", "held-still-0"):
            page.clock.run_for(30)
            expect(pose).to_have_attribute("href", "#" + frame)
        page.clock.run_for(180)
        expect(pose).to_have_attribute("href", "#held-still-0")
        expect(pose).to_have_attribute("transform", "translate(120 120)")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        page.clock.run_for(29)
        assert page.evaluate("window.resumes") == 0
        page.clock.run_for(1)
        assert page.evaluate("window.resumes") == 1
        expect(pose).to_have_attribute("transform", "translate(120 120)")
    finally:
        context.close()


def check_goal_start(browser, url):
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
          // A 320 by 320 room leaves a baby landed at (160, 150) inside the goals' 100-pixel inset.
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          // Two frames for the drawn goal's first action, copied from the authored landing frame.
          const landing = document.getElementById('landing-1');
          for (const [id, fill] of [['planner-0', 'orange'], ['planner-1', 'olive']]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            frame.removeAttribute('data-pickup-sequence');
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          window.goals = [];
          document.addEventListener('babyz-resume-after-held', event => window.goals.push(event.detail.goal));
          // Word 0 draws 0 of 451, BabyGoalBabble.
          Math.random = () => 0;
        }""")
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        expect(pose).to_have_attribute("transform", "translate(160 150)")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        page.clock.run_for(29)
        assert page.evaluate("window.goals") == []
        # The hand-off update draws the goal and shows its first frame.
        page.clock.run_for(1)
        expect(pose).to_have_attribute("href", "#planner-0")
        assert page.evaluate("window.goals") == ["babble"]
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#planner-1")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#planner-1")
        # A grab during the action starts the landing's pickup. Word 819 then draws 204 of 451, the idle goal.
        page.evaluate("() => { Math.random = () => 819 / 32768; }")
        page.mouse.move(160, 150)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#landing-1")
        assert page.evaluate("window.goals") == ["babble", "idle"]
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#landing-1")
    finally:
        context.close()


def other_game_backup(mark, member):
    """An archive in the games' container with another game's mark and one of its members."""
    archive = BytesIO()
    with ZipFile(archive, "w") as files:
        files.writestr("backup.json", json.dumps({"format": mark, "version": 1}))
        files.writestr(member, b"another game's file")
    return archive.getvalue()


def check_storage(browser, url):
    """Keep the baby, a meal and an open window across a reload, back them up, change them and restore the backup.
    Another game's backup and a damaged one are refused before anything is written."""
    from playwright.sync_api import expect

    save = authored_kept_save()
    name, _ = saved_baby_identity(save)
    key = "babyz:baby:" + sha256(save).hexdigest()
    kept_line = f"{name} is kept in this browser, in the Nursery."
    context = browser.new_context(viewport={"width": 360, "height": 360}, accept_downloads=True)
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        status = page.locator("#babyz-storage-status")
        left = page.get_by_role("checkbox", name="Left window")

        def kept():
            record = json.loads(page.evaluate("key => localStorage.getItem(key)", key))
            return record["room"], b64decode(record["save"])

        def feed(changes):
            page.evaluate("""changes => document.dispatchEvent(new CustomEvent('babyz-care-fields', {detail: changes}))""",
                          changes)

        def restore(archive, reloads=False):
            with page.expect_file_chooser() as chooser:
                page.get_by_role("button", name="Restore").click()
            file = {"name": "backup.zip", "mimeType": "application/zip", "buffer": archive}
            if reloads:
                with page.expect_navigation():
                    chooser.value.set_files(file)
            else:
                chooser.value.set_files(file)

        expect(status).to_have_text(kept_line)
        room, rested = kept()
        assert room == "Nursery"
        initial = read_care_fields(rested)
        assert initial.brains == (100, 47, 50, 3, 4, 5, 6, 7, 12)
        assert initial.saved_time > read_care_fields(save).saved_time + 180 * 60
        # A meal changes fullness and meal time, and the page stamps the save.
        feed({"fullness": 60, "lastMealTime": 1_200_000_000})
        fed = kept()[1]
        fields = read_care_fields(fed)
        assert (fields.brains, fields.last_meal_time) == ((100, 60, 50, 3, 4, 5, 6, 7, 12), 1_200_000_000), fields
        assert fields.saved_time >= initial.saved_time
        assert saved_baby_identity(fed) == saved_baby_identity(save)
        left.press("Space")
        expect(left).to_be_checked()
        page.reload()
        expect(status).to_have_text(kept_line)
        expect(left).to_be_checked()
        assert kept() == ("Nursery", fed)
        with page.expect_download() as pending:
            page.get_by_role("button", name="Back Up").click()
        download = pending.value
        assert download.suggested_filename.startswith("babyz-player-backup-"), download.suggested_filename
        backup = download.path().read_bytes()
        expect(status).to_have_text("The download has started. Keep the file outside this browser.")
        with ZipFile(BytesIO(backup)) as archive:
            assert archive.namelist()[0] == "backup.json"
            manifest = json.loads(archive.read("backup.json"))
            assert (manifest["format"], manifest["babies"][0]["room"]) == ("babyz-player-backup", "Nursery"), manifest
            assert archive.read(f"Babyz/Babies/{sha256(save).hexdigest()}.baby") == fed
            settings = json.loads(archive.read("Babyz/Settings/storage.json"))
            assert ["babyz:Nursery:window:NURSERY_L_WIND", "1"] in settings["entries"], settings
        # After another meal and a closed window, Restore loads the page again with the backup's baby and window.
        feed({"fullness": 70})
        left.press("Space")
        expect(left).not_to_be_checked()
        restore(backup, reloads=True)
        expect(status).to_have_text("Restored 1 baby and the rooms. " + kept_line)
        expect(left).to_be_checked()
        assert kept() == ("Nursery", fed)
        before = page.evaluate("() => JSON.stringify(Object.entries(localStorage).sort())")
        for archive, said in (
                (other_game_backup("petz-player-backup", "Pets/Other game.pet"),
                 "This is a Petz Reframed backup. Open File > Restore... in Petz Reframed."),
                (other_game_backup("oddballz-player-backup", "Oddballz/Game/saved.json"),
                 "This is a backup of Oddballz, not of Babyz. Restore it in Oddballz, with File > Restore... there."),
                (backup[:-1], "Invalid file library backup: missing ZIP end record.")):
            restore(archive)
            expect(status).to_have_text(said)
            assert page.evaluate("() => JSON.stringify(Object.entries(localStorage).sort())") == before
        assert not errors, errors
    finally:
        context.close()


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--mobile-only", action="store_true", help="Check mobile playback across baby pickup and release")
    group.add_argument("--landing-only", action="store_true",
                       help="Check landing completion, elevated release, the resume, the drawn goal's first frames "
                            "and interruption by a second pickup")
    group.add_argument("--picture-only", action="store_true", help="Choose an indexed BMP and restore its frame on reload")
    group.add_argument("--save-only", action="store_true", help="Export, reject a damaged copy and reopen a valid save")
    group.add_argument("--storage-only", action="store_true",
                       help="Keep the baby and a window across a reload, then back them up and restore them")
    group.add_argument("--kitchen-only", action="store_true",
                       help="Seat the baby in the high chair, feed it from the bottle and lift it out, then carry a "
                            "food out of the refrigerator and back")
    args = parser.parse_args()
    with authored_nursery_server() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--disable-gpu"])
        try:
            full = not (args.mobile_only or args.landing_only or args.picture_only or args.save_only or args.storage_only
                        or args.kitchen_only)
            if full or args.storage_only:
                check_storage(browser, url)
            if args.save_only:
                page = browser.new_page()
                page.goto(url)
                check_renamed_download(page)
            if full or args.mobile_only:
                check_mobile(browser, url)
            if full or args.landing_only:
                check_landing(browser, url)
                check_elevated_release(browser, url)
                check_goal_start(browser, url)
            if full or args.picture_only:
                check_picture(browser, url)
            if full:
                for touch in (False, True):
                    check_input(browser, url, touch)
            if full or args.kitchen_only:
                with authored_kitchen_server() as kitchen:
                    check_kitchen(browser, kitchen)
                    check_fridge(browser, kitchen)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
