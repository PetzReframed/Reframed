"""Exercise Babyz pickup, landing, window persistence, save export, storage, backup, the camera, the closets, the
Baby Book, File Manager, the Back Yard's balls, the Kitchen's Sponge, foods, Rag, Cracker Box and Cookie Jar, a treat
from the hand, a spoonful from the Spoon, the baby's voice, a frame of the baby drawn live, its eyelids, the idle
goal's crawl, the baby turned back into the room, the changing table, the diaper genie and the mirror over HTTP."""

import argparse
from base64 import b64decode, b64encode
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from html import escape
from io import BytesIO
import json
import math
from pathlib import Path
import re
import struct
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import time
from types import SimpleNamespace
from unittest import mock
from zipfile import ZipFile

from deploy.server import GameServer, babyz_compression, load_babyz_nursery, production_handler
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for, resolve_babyz_bundle_root
from server.petz.textures import png_image
from tests.babyz.baby_fixture import baby_name
from tools.babyz.adoption import new_baby
from tools.babyz.baby_book import BOOK_BITMAPS, photo_palette
from tools.babyz.care_fields import read_care_fields
from tools.babyz.chest import CHEST_MODULE, SLOTS
from tools.babyz.diaper_genie import genie_layer, genie_scripts
from tools.babyz.entry_animation import BABBLE_ACTIONS, PHONEME_ACTIONS, VOCAL_ACTIONS
from tools.babyz.hosted_nursery import write_hosted_nursery
from tools.babyz.house_browser import VOICE_LINE, VOICE_MODULE
from tools.babyz.mirror import mirror_view
from tools.babyz.nursery_browser import (clip_sources, image_source, movable_toy_element, play_foley, save_copy_panel,
                                         saved_baby_identity, saved_body_parts, storage_panel)
from tools.babyz.page_modules import (CLOSET_MODULE, DOLL_MODULE, HOUSE_MODULE, LIVE_MODULE, ROOM_MODULES,
                                      SPEECH_MODULE,
                                      import_map, inline_module, module_script)
from tools.babyz.pose_preview import BABY_VOICE_LISTENER
from tools.babyz.voice_words import build_dictionary, converted
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

# One red pixel, in a bottom-up 24-bit DIB with a padded scanline.
PORTRAIT = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + b"\0\0\xff\0"
REPO_ROOT = Path(__file__).resolve().parents[2]


def decode_kept_baby_record(raw_json: str) -> tuple[str, bytes]:
    record = json.loads(raw_json)
    if record.get("version") == 1:
        return record["room"], b64decode(record["save"])
    out = subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {readFileSync} from 'node:fs';"
            "import {readBabyRecord} from './web/babyz/storage.mjs';"
            "const {room, save} = readBabyRecord(readFileSync(0, 'utf8'));"
            "process.stdout.write(JSON.stringify({room, save: Buffer.from(save).toString('base64')}));",
        ],
        input=raw_json.encode("utf-8"),
        cwd=REPO_ROOT,
    )
    decoded = json.loads(out)
    return decoded["room"], b64decode(decoded["save"])


def authored_save():
    header = bytearray(0x435)
    struct.pack_into("<256s", header, 2, baby_name("source").encode("cp1252"))
    body = b"pfmagic1\0authored history\0"
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body))
    struct.pack_into("<i", header, 0x431, 3)
    struct.pack_into("<H", header, 0x31c, sum(header))
    portrait = struct.pack("<I", len(PORTRAIT)) + PORTRAIT
    return bytes(header) + body + b"pfmagic2\0" + portrait * 2


def authored_kept_save(*, play_time=None):
    """The baby the page keeps: a body laid out as PetzInfoPOD::StreamOut writes it (babyz/feeding.md), counted here
    without the care-field tool: the marker, 74 packed bytes, a 0x960-byte block and the nine brain values."""
    header = bytearray(0x435)
    struct.pack_into("<256s", header, 2, baby_name("kept").encode("cp1252"))
    struct.pack_into("<i", header, 0x431, 2)
    fields = bytearray(range(74))
    brains = (99, 47, 50, 3, 4, 5, 6, 7, 12)
    if play_time is not None:
        # A long absence advances the Kitchen fixture's pox to 50. Its first update in the hand
        # then caps energy at zero. A toy search needs a well baby returning without an absence.
        struct.pack_into("<i", fields, 66, int(play_time.timestamp()))
        brains = (99, 47, 50, 0, 0, 0, 0, 7, 12)
    body = b"pfmagic1\0" + fields + bytes(0x960) + struct.pack("<9i", *brains) + b"authored history\0"
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
    return bytes(header) + body + b"pfmagic2\0" + struct.pack("<I", len(PORTRAIT)) + PORTRAIT


def check_renamed_download(page):
    from playwright.sync_api import expect
    original = authored_save()
    initial, load_type = saved_baby_identity(original)
    filename = f"{initial}.baby"
    replacement = baby_name("copy")[:11] + "é"
    page.get_by_text("Export a renamed .baby file", exact=True).click()
    file = page.get_by_label("Local baby file")
    file.set_input_files({"name": filename, "mimeType": "application/octet-stream", "buffer": original})
    name = page.get_by_label("Baby name")
    export = page.get_by_role("button", name="Download renamed copy")
    status = page.locator("#baby-save-copy output")
    expect(name).to_have_value(initial)
    name.fill(replacement)
    with page.expect_download() as pending:
        export.click()
    download = pending.value
    assert download.suggested_filename == replacement + ".baby"
    renamed = download.path().read_bytes()
    assert saved_baby_identity(renamed) == (replacement, load_type)
    assert saved_body_parts(renamed) == saved_body_parts(original)
    assert renamed[0x31e:] == original[0x31e:]
    # Leave the valid header and body intact, but truncate the second portrait.
    file.set_input_files({"name": "truncated-" + filename, "mimeType": "application/octet-stream", "buffer": renamed[:-1]})
    expect(status).to_have_text("Invalid Babyz body checksum or portrait framing.")
    expect(name).to_have_value("")
    expect(name).to_be_disabled()
    expect(export).to_be_disabled()
    file.set_input_files({"name": download.suggested_filename, "mimeType": "application/octet-stream", "buffer": renamed})
    expect(name).to_have_value(replacement)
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
        # Counted from the page's start: the update after the entry ends the entry's goal and draws the next one.
        page.add_init_script("""
          window.resumes = 0;
          document.addEventListener('babyz-resume-after-held', () => window.resumes++);
        """)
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
        # Polled with page.evaluate: wait_for_function compiles its condition in the page, which the page's script
        # policy refuses.
        for _ in range(100):
            if page.evaluate("window.resumes") == 1:
                break
            page.wait_for_timeout(50)
        assert page.evaluate("window.resumes") == 1, page.evaluate("window.resumes")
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
        # The floor test after the descent starts action 20, and the completed landing resumes the planner, which draws
        # the next goal.
        for _ in range(100):
            if page.evaluate("window.resumes") == 2:
                break
            page.wait_for_timeout(50)
        assert page.evaluate("window.resumes") == 2, page.evaluate("window.resumes")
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
def authored_nursery_server(live="", *, play_time=None):
    """The authored Nursery served through the production handler, with `live`, the markup of a live baby, before the
    playback's module."""
    root = Path(__file__).resolve().parents[2]
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        page = (root / "tests/babyz/fixtures/nursery.html").read_text(encoding="utf-8")
        page = page.replace("<!-- inline playback -->", live + "<!-- inline playback -->")
        png = png_image(2, 1, bytes([0, 1]), ["#0c2238", "#d22b41"])
        backdrop = f'<img class="backdrop" width="2" height="1" style="position:absolute;pointer-events:none" src="{image_source(png)}" alt="Nursery">'
        page = page.replace("<!-- authored backdrop -->", backdrop)
        page = page.replace("<!-- inline playback -->", inline_module(root / "web/babyz/entry-playback.mjs"))
        mobile = (root / "web/babyz/mobile.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- mobile playback -->", f'<script type="module">{mobile}</script>')
        picker = (root / "tools/babyz/picture_frame.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- picture picker -->", f'<script type="module">{picker}</script>')
        windows = (root / "web/babyz/window-state.mjs").read_text(encoding="utf-8")
        page = page.replace("<!-- window state -->", f'<script type="module">{windows}</script>')
        page = page.replace("<!-- page modules -->", import_map(ROOM_MODULES))
        page = page.replace("<!-- storage panel -->", storage_panel("Nursery", authored_kept_save(play_time=play_time)))
        write_hosted_nursery(page.replace("<!-- save panel -->", save_copy_panel()), route)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        base = handler_for(store, runtime_config={}, web_root=route,
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


# The live baby of tests/babyz/live-models.test.mjs: two balls of one depth in frame 11, scales of 256 so that the balls
# keep their coordinates and half their diameters, in a gray palette where index i is #iiiiii. The pose view lists the
# entry's second frame for the page to make, with the landing ball and the pickup center
# (babyz/live-drawing.md#on-the-pages).
LIVE_BABY = {
    "name": "Authored baby", "palette": ["#" + f"{index:02x}" * 3 for index in range(256)], "roll": 0,
    "scales": {"points": 256, "balls": 256}, "drawSmallBalls": False, "drawLinesBeforeBalls": False,
    "balls": [{"diameter": 10, "shown": True, "fill": fill, "outline": -1, "outlineColor": -1, "fuzz": 0,
               "texture": None} for fill in (40, 90)],
    "lines": [], "paintBalls": [], "textures": [], "polygons": [], "eyes": [], "baseBallCount": 2, "addedGroups": [],
    "attached": {}, "tears": [],
    "origin": [0, 0], "frames": {"11": {"frame": [[0, 0, 5, 0, 0, 0], [4, 0, 5, 0, 0, 0]]}},
    "groups": [["entry-reference-1", 11, {}]], "ballPoints": {"data-landing-ball": 1, "data-grab-center": 0}}


def check_live_baby(browser, url):
    """The page makes the group of a live frame that the pose view lists. When the baby's place shows the frame, it
    draws the frame into its group and gives the group the data that comes from the frame's balls."""
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(url, wait_until="load")
        attributes = """() => Object.fromEntries([...document.getElementById('entry-reference-1').attributes]
          .map(attribute => [attribute.name, attribute.value]))"""
        made = page.evaluate(attributes)
        assert made == {"id": "entry-reference-1", "data-live-frame": "11"}, made
        page.evaluate("document.getElementById('room-entry-pose').setAttribute('href', '#entry-reference-1')")
        fills = """() => {
          const canvas = document.querySelector('[data-live-layer="body"] canvas');
          if (!canvas || !canvas.width || !canvas.height) return [];
          const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
          const colors = new Set();
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3]) {
              colors.add('#' + [data[i], data[i + 1], data[i + 2]]
                .map(part => part.toString(16).padStart(2, '0')).join(''));
            }
          }
          return [...colors].sort();
        }"""
        poll(page, lambda: page.evaluate(fills), message="The page did not draw the live frame")
        assert page.evaluate(fills) == ["#282828", "#5a5a5a"]
        # The balls deepest first, ball order for one depth, their squares widened by five pixels from (-10, -10) to
        # (14, 10), ball 1 for the landing and ball 0 for the pickup center.
        shown = page.evaluate(attributes)
        assert shown == {**made, "data-hit-balls": "[[0,0,0,5],[1,4,0,5]]", "data-hold-center": "2,0",
                         "data-landing-ball": "4,0", "data-frame-height": "20", "data-grab-center": "0,0"}, shown
        # Keep the same pose. The drawing and the pickup circles must change together.
        body = page.locator("#entry-reference-1")
        snapshot = """() => {
          const canvas = document.querySelector('[data-live-layer="body"] canvas');
          const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
          return `${canvas.width}x${canvas.height}:` + Array.from(data).join(',');
        }"""
        original = page.evaluate(snapshot)
        for fatness, radius in ((100, 8), (0, 3), (75, 5)):
            page.evaluate("""fatness => document.dispatchEvent(new CustomEvent("babyz-care-fields",
                              {detail: {fatness}}))""", fatness)
            assert json.loads(body.get_attribute("data-hit-balls"))[0] == [0, 0, 0, radius]
            assert (page.evaluate(snapshot) == original) == (radius == 5)
        assert not errors, errors
    finally:
        page.close()


# That baby as a head with two eyes, each 12 pixels from its center to its edge, their irises and a hand over the lower
# right of the second eye. The pose view names the color of the upper lids, the head's color for the other lids and the
# second ball of [Eyes] (babyz/live-drawing.md#the-lids-on-the-pages).
EYED_BABY = {
    **LIVE_BABY, "eyes": [{"eye": 1, "iris": 3}, {"eye": 2, "iris": 4}], "baseBallCount": 6,
    "balls": [{**LIVE_BABY["balls"][0], "diameter": diameter, "fill": fill}
              for diameter, fill in ((80, 40), (24, 200), (24, 200), (12, 10), (12, 10), (12, 150))],
    "frames": {"11": {"frame": [[x, y, z, 0, 0, 0] for x, y, z in
                                ((0, 0, 50), (-16, -4, 10), (16, -4, 10), (-16, -4, 5), (16, -4, 5), (22, 2, 0))]}}}
LID_COLORS = ('<svg width="0" height="0"><g id="baby-eyes" data-upper="#d0a080" data-skin="#282828" data-left="2"></g>'
              '</svg>')


def check_eyelids(browser, url):
    """The page draws the eyelids of a rested baby over the top of its eyes and nowhere else, not on a hand before an
    eye either. They shut over the irises when the playback asks for it, and by themselves in a blink, after which they
    open again. They look the same when the frames lie in a closed element, as on the house page."""
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def ask(expression):
        page.evaluate("""expression => document.dispatchEvent(new CustomEvent('babyz-baby-eyes', {
          detail: {expression, tired: 0, now: true}}))""", expression)

    def seen():
        # What the player sees of each eye: near its top, on the iris, beside the iris, right above the eye and on the
        # iris's lower right, where the hand covers the second eye.
        shot = b64encode(page.locator(".scene svg").screenshot()).decode("ascii")
        points = [(x + dx, 106 + dy) for x in (44, 76) for dx, dy in ((0, -10), (0, 0), (9, 0), (0, -14), (2, 2))]
        colors = page.evaluate("""async ([shot, points]) => {
          // The page's policy refuses a data image, not a bitmap made from its bytes.
          const bytes = Uint8Array.from(atob(shot), letter => letter.charCodeAt(0));
          const picture = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
          const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
          context.drawImage(picture, 0, 0);
          return points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)]
            .map(part => part.toString(16).padStart(2, '0')).join(''));
        }""", [shot, points])
        return colors[:5], colors[5:]

    rested, shut = (["d0a080", "0a0a0a", "c8c8c8", "282828"], ["d0a080", "d0a080", "d0a080", "282828"])
    rested, shut = (rested + ["0a0a0a"], rested + ["969696"]), (shut + ["d0a080"], shut + ["969696"])
    try:
        page.goto(url, wait_until="load")
        page.evaluate("document.getElementById('room-entry-pose').setAttribute('href', '#entry-reference-1')")
        ask("normal")
        poll(page, lambda: seen() == rested, message="The page did not draw the lids of a rested baby")
        ask("closed")
        poll(page, lambda: seen() == shut, message="The page did not shut the baby's eyes")
        ask("normal")
        poll(page, lambda: seen() == rested, message="The page did not open the baby's eyes")
        # A blink is over in a few updates, too soon for a look from here, so the page itself watches for an upper lid
        # over more than 16 of the 24 rows of its eye on the live canvas, where the rested lid covers eight.
        page.evaluate("""() => {
          const canvas = document.querySelector('[data-live-layer="body"] canvas');
          const context = canvas.getContext('2d');
          const put = context.putImageData.bind(context);
          const check = image => {
            let rows = 0;
            for (let row = 29; row < 53; row++) {
              const at = (row * image.width + 29) * 4;
              if (image.data[at] === 0xd0 && image.data[at + 1] === 0xa0 && image.data[at + 2] === 0x80) rows++;
            }
            if (rows > 16) {
              context.putImageData = put;
              window.blinked = true;
            }
          };
          context.putImageData = function (image, x, y) {
            put(image, x, y);
            check(image);
          };
          if (canvas.width && canvas.height) check(context.getImageData(0, 0, canvas.width, canvas.height));
        }""")
        poll(page, lambda: page.evaluate("window.blinked === true"), message="The baby did not blink")
        poll(page, lambda: seen() == rested, message="The baby's eyes stayed shut after the blink")
        page.evaluate("""() => {
          const view = document.createElement('details');
          view.append(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
          view.firstChild.append(document.getElementById('entry-reference-1'));
          document.body.append(view);
        }""")
        poll(page, lambda: seen() == rested, message="The eyes look different from a closed element")
        ask("closed")
        poll(page, lambda: seen() == shut, message="The page did not shut the eyes from a closed element")
        assert not errors, errors
    finally:
        page.close()


def kitchen_frame(frame_id, fill, *, pickup="held-reference-", states=None, sound=None):
    """An authored frame whose ball 70 lies 5 below its center and whose suckle ball 10 above it."""
    extra = f' data-states="{states}"' if states else ""
    extra += f' data-sound="{sound}"' if sound else ""
    return (f'<g id="{frame_id}" data-hit-balls="[[81,0,0,12]]" data-grab-center="0,0" data-hold-center="0,0" '
            f'data-landing-ball="0,5" data-frame-height="24" data-suckle-ball="0,-10" '
            f'data-pickup-sequence="{pickup}"{extra}><circle r="12" fill="{fill}"/></g>')


@contextmanager
def authored_kitchen_server(spoon=False):
    """An authored Kitchen: the chair's seat at (150, 100), two frames of each high chair action and of the bite, a
    bottle whose ball 3 lies at (4, -6) from the hand, and a refrigerator at (190, 5)-(260, 75) with six slots and a
    jar in slot 2, served through the production handler as the Nursery is. A Cracker Box rests at (10, 70)-(40, 100)
    with one hidden cracker, whose 12-pixel frames put its hold anchor, (300, 300), on their middle, and the page holds
    the layered actions of a treat bitten from the hand, its chews and its swallow
    (babyz/feeding.md#a-treat-from-the-hand).

    With `spoon` the Kitchen also has a food closet at (20, 5)-(80, 60) whose first slot gives the Spoon, the layered
    action of a spoon's bite, and a jar of two portions. The hand holds the Spoon at its ball 2. Its ball 4, which the
    baby bites, lies at (-6, -2) from there and its ball 18, which dips, at (-8, 0). It has its prepared poses and no
    live model, so it does not turn (babyz/feeding.md#the-spoon-in-the-browser)."""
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
              kitchen_frame("spoon-bite-0", "tan", pickup="chair-lift-", states="42,42"),
              kitchen_frame("spoon-bite-1", "khaki", pickup="chair-lift-"),
              kitchen_frame("chair-lift-0", "plum", states="42,6")]
    # The bite, a chew and the swallow, each with its sound, as the Node test's seated baby has them
    # (tests/babyz/kitchen-spoon.test.mjs).
    layered = "".join(f'<g id="layered-{name}" data-frames="{count}"><g data-layer-frame="{at}" data-sound="{sound}">'
                      f'</g></g>' for name, count, at, sound in (("hand-bite", 0, 0, "2420"), ("chew", 3, 1, "2400"),
                                                                  ("swallow", 2, 0, "2440")))
    if spoon:
        # The spoon's bite, which plays the baby's sound and the chomp in no frame, as the Node test's has them.
        layered += ('<g id="layered-bite" data-frames="0"><g data-layer-frame="0" data-sound="2430,2431"></g>'
                    '<g data-layer-frame="0" data-sound="2420"></g></g>')
    still_groups = ("RestingA", "GrabbedA", "DroppedA")
    box = movable_toy_element(320, 160, "Cracker Box", "cracker-box", "", "Kitchen", "", -275, -210,
                              toy_frames(still_groups, 285, 280, 30,
                                         image_source(png_image(30, 30, bytes(900), ["#d09030"]))))
    cracker = movable_toy_element(320, 160, "Cracker", "cracker-1", "", "Kitchen",
                                  ' data-edible="100" data-flavor="-1"', 0, 0,
                                  toy_frames(still_groups, 294, 294, 12,
                                             image_source(png_image(12, 12, bytes(144), ["#e8c070"]))),
                                  hidden=True, kind="cracker")
    # The Spoon and the Milk Bottle listen before the refrigerator's module restores what the Kitchen keeps.
    names = ("entry-playback.mjs", "milk-bottle.mjs", *(("spoon.mjs",) if spoon else ()), "meals.mjs",
             "kitchen-fridge.mjs", "intercom.mjs", *(("kitchen-closet.mjs",) if spoon else ()))
    scripts = "".join(inline_module(root / "web/babyz" / name) for name in names)
    # The jar's away frames stand on the bottom of each slot's row, frame 1 in the first row and 2 in the second.
    places = [[1, 113, -75], [1, 128, -75], [1, 141, -75], [2, 113, -42], [2, 128, -42], [2, 141, -42]]
    closet_doors = closet = spoon_toy = portions = ""
    if spoon:
        closet_doors = ('<rect data-closet-shown="shut" x="20" y="5" width="60" height="55" fill="peru"/>'
                        '<rect data-closet-shown="open" display="none" x="20" y="5" width="60" height="55" '
                        'fill="wheat"/>')
        closet = ('<svg class="closet-contents" id="kitchen-closet" viewBox="0 0 320 160" data-open="false" '
                  'data-opening="20,5,80,60" data-closing="20,5,26,60" data-slots="30,10,50,30" data-columns="1" '
                  'data-limit="1" data-keeps="spoon" data-drop="20,5,80,60"><g data-closet-shown="open" display="none">'
                  '<rect data-closet-item="spoon" data-slot="0" data-entry="0" data-takes="spoon" x="30" y="10" '
                  'width="20" height="20" fill="gray"/></g></svg>')
        spoon_toy = ('<svg class="movable-toy" viewBox="0 0 320 160"><g id="spoon" role="img" aria-label="Spoon" '
                     'display="none" data-hold-ball="0,0" data-mouth-ball="-6,-2" data-dip-ball="-8,0" '
                     'data-draw-rect="-10,-4,6,4" data-food="" transform="translate(0 0)">'
                     '<rect x="-10" y="-4" width="16" height="8" fill="none" pointer-events="all"/>'
                     '<g data-spoon-pose="empty"><circle cx="-7" r="3" fill="gray"/></g>'
                     '<g data-spoon-pose="bitten" display="none"><circle cx="3" r="2" fill="gray"/></g>'
                     '<g data-spoon-pose="full-banana-food-jar" display="none"><circle cx="-7" r="3" fill="gold"/></g>'
                     '</g></svg>')
        portions = ' data-capacity="2" data-taken="0"'
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored Kitchen feeding fixture</title>
{import_map(ROOM_MODULES)}
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: 320px; touch-action: none }}
  .scene svg {{ display: block; width: 320px; height: 160px }}
  .scene .movable-toy, .scene .fridge-contents, .scene .closet-contents {{ position: absolute; inset: 0;
                                                                           pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
</style>
<div class="scene" data-chair-sit="150,100">
  <svg viewBox="0 0 320 160" aria-label="Kitchen"><rect width="320" height="160" fill="beige"/>
    <defs>{"".join(frames)}</defs>{closet_doors}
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
       data-hold-magic="300,300" data-flavor="0"{portions} data-food-kind="banana-food-jar" display="none"
       transform="translate(0 0)">
    <rect x="290" y="290" width="16" height="16" fill="none" pointer-events="all"/>
    <rect data-food-frame="grabbed" display="none" x="290" y="285" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="grabbed" display="none" x="291" y="285" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="dropped" display="none" x="290" y="288" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="resting" display="none" x="290" y="290" width="16" height="16" fill="gold"/></g></svg>
  {closet}
  {spoon_toy}
  {box}
  {cracker}
</div>
<output id="baby-touch"></output>
<output id="baby-care" data-fullness="50" data-fatness="50" data-last-meal-time="0"></output>
{storage_panel("Kitchen", authored_kept_save())}
<svg id="baby-pose" width="0" height="0"><g data-frame="0"></g></svg>
<svg width="0" height="0" aria-hidden="true"><defs>{layered}</defs></svg>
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
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def check_kitchen(browser, url):
    """Seat the baby, feed it from the bottle, lift it out and download the played baby after a reload."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360}, accept_downloads=True)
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
        # The load, long after the kept save, restored the energy to 100 and, as the kept baby is ill without having
        # caught the illness, made it well with fullness 50 (storage-page.mjs restedIllness).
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
        # The first update passes the initial deadline.
        expect(care).to_have_text("Fullness: 49")
        # While away, the chicken pox advanced from 6 to 50. After the first deadline the
        # sickness check caps energy at 100 minus the peak sickness of 100.
        expect(page.locator("#babyz-storage")).to_have_attribute("data-brain6", "50")
        expect(page.locator("#babyz-storage")).to_have_attribute("data-brain3", "100")
        expect(page.locator("#babyz-storage")).to_have_attribute("data-energy", "0")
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
        # Ball 3 stays at the mouth while the hand remains within 100 of the baby.
        page.mouse.move(180, 91)
        expect(bottle).to_have_attribute("data-hand", "180,91")
        expect(bottle).to_have_attribute("transform", "translate(146 91)")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#suckle-a-1")
        # The first completed action is a meal, which the page shows and hands to the storage.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-a-0")
        expect(care).to_have_text("Fullness: 53")
        meal_time = int((start + timedelta(minutes=1)).timestamp())
        kept = [detail for kind, detail in page.evaluate("window.feeding") if kind == "babyz-care-fields"]
        assert kept == [{"energy": 99, "fullness": 49}, {"sickness": 100, "energy": 0},
                        {"fullness": 53, "fatness": 51, "lastMealTime": meal_time}], kept
        # Taken away, the bottle ends the suckle state: the rest of action 62, the transition, then action 433.
        page.mouse.move(300, 150)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-a-1")
        expect(whole).not_to_have_attribute("display", "none")
        expect(bottle).to_have_attribute("transform", "translate(300 150)")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#suckle-end-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-sit-0")
        page.mouse.up()
        expect(bottle).not_to_have_attribute("data-held", "true")
        kinds = [kind for kind, _ in page.evaluate("window.feeding")]
        assert kinds == ["babyz-care-fields", "babyz-care-fields", "babyz-resume-after-held",
                         "babyz-milk-bottle-pickup", "babyz-suckle-start",
                         "babyz-script-sound", "babyz-meal", "babyz-care-fields", "babyz-suckle-end",
                         "babyz-script-sound", "babyz-milk-bottle-drop"], kinds
        assert page.evaluate("window.feeding")[2][1] == {"goal": "highchair"}
        # Lifted out with action 442 and released on the floor away from the chair, the baby lands.
        page.mouse.move(150, 95)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#chair-lift-0")
        page.mouse.move(40, 95)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        original = authored_kept_save()
        key = "babyz:baby:" + sha256(original).hexdigest()
        kept_room, kept_bytes = decode_kept_baby_record(page.evaluate("key => localStorage.getItem(key)", key))
        assert kept_room == "Kitchen"
        page.reload()
        expect(care).to_have_text("Fullness: 53")
        expect(care).to_have_attribute("data-fatness", "51")
        expect(care).to_have_attribute("data-last-meal-time", str(meal_time))
        with page.expect_download() as pending:
            page.get_by_role("button", name="Download .baby").click()
        download = pending.value
        assert download.suggested_filename == f"Babyz-{saved_baby_identity(original)[0]}.baby"
        played = download.path().read_bytes()
        assert played == kept_bytes
        assert saved_baby_identity(played) == saved_baby_identity(original)
        assert saved_body_parts(played)[1] == saved_body_parts(original)[1]
        fields = read_care_fields(played)
        assert fields.brains == (0, 53, 51, 100, 0, 0, 50, 7, 12), fields
        assert fields.last_meal_time == fields.saved_time == meal_time, fields
        assert not errors, errors
    finally:
        context.close()


def check_fridge(browser, url):
    """Open the refrigerator, take the jar out of its slot, let it fall to the floor, put it back into another slot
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
        # Released gently above the floor at y 100, the jar falls and meets it on the third update: the resting
        # frame's bottom comes to 101, drawn 8 lower for the three updates that brought it forward.
        page.mouse.move(121, 60)
        page.wait_for_timeout(100)
        page.mouse.up()
        expect(jar).not_to_have_attribute("data-held", "true")
        expect(jar).to_have_attribute("transform", "translate(-179 -197)")
        expect(page.locator('#banana-food-jar [data-food-frame="resting"]')).not_to_have_attribute("display", "none")
        # Taken from the floor and released gently over the empty slot 4, the jar goes back into the refrigerator.
        page.mouse.move(119, 101)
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


CRACKER = "kitchen-cracker-1-closet-1"


def check_cracker_box(browser, url):
    """Press the Cracker Box's band for a cracker, set the cracker down on the floor, where the room keeps it, then let
    it go gently over the band: the box takes it, and it goes with its record
    (babyz/toys.md#the-treat-boxes-on-the-pages)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("""() => {
          window.box = [];
          for (const type of ['babyz-cracker-pickup', 'babyz-cracker-drop', 'babyz-cracker-box-pickup',
                              'babyz-cracker-box-drop', 'babyz-treat-drop']) {
            document.addEventListener(type, event => window.box.push([type, event.target.id]), true);
          }
        }""")
        cracker, box = page.locator("#" + CRACKER), page.locator("#kitchen-cracker-box")
        # The box rests at (10, 70)-(40, 100), and its band is its top 25 rows. A press there gives the hand a copy of
        # the hidden cracker, and the box stays where it is.
        page.mouse.move(25, 78)
        page.mouse.down()
        expect(cracker).to_have_attribute("aria-pressed", "true")
        expect(box).to_have_attribute("aria-pressed", "false")
        expect(box).to_have_attribute("transform", "translate(-275 -210)")
        # Set down away from the box, it falls to the floor, and the room keeps it among its copies with its place.
        gently(page, 100, 92)
        expect(cracker).to_have_attribute("aria-pressed", "false")
        still(page, CRACKER)
        x, y = translation(page, CRACKER)
        key = "babyz:Kitchen:toy:" + CRACKER
        record = page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)
        assert 5 <= record["size"] <= 10 and cracker.get_attribute("data-toy-size") == str(record["size"]), record
        assert record["rect"] == [x + 294, y + 294, x + 306, y + 306], (record, x, y)
        assert page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:toys'))") == {
            "away": [], "copies": [CRACKER]}
        # Let go gently with its draw point, the middle of its frame, in the band, it goes into the box.
        page.mouse.move(*toy_centre(page, CRACKER))
        page.mouse.down()
        expect(cracker).to_have_attribute("aria-pressed", "true")
        gently(page, 25, 78)
        expect(cracker).to_have_count(0)
        assert page.evaluate("key => localStorage.getItem(key)", key) is None
        assert page.evaluate("() => localStorage.getItem('babyz:Kitchen:toys')") is None
        events = page.evaluate("window.box")
        box_id = "kitchen-cracker-box"
        assert events == [["babyz-cracker-pickup", CRACKER], ["babyz-cracker-box-drop", box_id],
                          ["babyz-treat-drop", CRACKER], ["babyz-cracker-drop", CRACKER],
                          ["babyz-cracker-pickup", CRACKER], ["babyz-treat-drop", CRACKER],
                          ["babyz-cracker-drop", CRACKER]], events
        assert not errors, errors
    finally:
        context.close()


def check_treat(browser, url):
    """Seat the baby in the high chair, take a cracker from the Cracker Box and hold it at the baby's mouth: the baby
    bites it from the hand, the cracker goes with its record, and the swallow is a meal of the cracker's flavor, -1
    (babyz/feeding.md#a-treat-from-the-hand)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # The page's clock runs one update per run_for(30), as in check_kitchen, so the hand holds the cracker still
        # while the baby's offer, bite and chews come in their updates.
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose, care, cracker = page.locator("#room-entry-pose"), page.locator("#baby-care"), page.locator("#" + CRACKER)
        page.evaluate("""() => {
          window.feeding = [];
          for (const type of ['babyz-treat-eaten', 'babyz-meal']) {
            document.addEventListener(type, event => window.feeding.push([type, event.detail ?? null]), true);
          }
          // Word 0 gives four chews and one more action 433 after the bite.
          Math.random = () => 0;
        }""")

        def updates(count, until):
            for _ in range(count):
                page.clock.run_for(30)
                if until():
                    return True
            return False

        def heard(kind):
            return [detail for each, detail in page.evaluate("window.feeding") if each == kind]

        # The rested load made the kept baby well with fullness 50 (storage-page.mjs restedIllness).
        expect(care).to_have_text("Fullness: 50")
        # Released with its draw point in the seat's region, the baby is seated as in check_kitchen.
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(150, 60)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#chair-drop-0")
        page.clock.run_for(30)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-sit-0")
        # A press in the Cracker Box's band puts a cracker in the hand, which holds it by its middle at the suckle ball,
        # (150, 85).
        page.mouse.move(25, 78)
        page.mouse.down()
        expect(cracker).to_have_attribute("aria-pressed", "true")
        page.mouse.move(150, 85)
        expect(cracker).to_have_attribute("transform", "translate(-150 -215)")
        # Every 7th update offers the held cracker, and the seated state hands the baby to the hand-fed state, which
        # opens the mouth and bites the cracker 0 pixels away: the module lets go of it and deletes it.
        assert updates(20, lambda: heard("babyz-treat-eaten")), "the baby did not bite the cracker"
        assert heard("babyz-treat-eaten") == [{"toy": CRACKER, "actor": "main"}], page.evaluate("window.feeding")
        expect(cracker).to_have_count(0)
        assert page.evaluate("key => localStorage.getItem(key)", "babyz:Kitchen:toy:" + CRACKER) is None
        assert page.evaluate("() => localStorage.getItem('babyz:Kitchen:toys')") is None
        # The last chew swallows the Food Blob, which took the cracker's flavor.
        assert updates(40, lambda: heard("babyz-meal")), "no meal followed the bite"
        assert heard("babyz-meal") == [{"flavor": -1}], page.evaluate("window.feeding")
        expect(care).to_have_text("Fullness: 53")
        page.mouse.up()
        assert not errors, errors
    finally:
        context.close()


def check_spoon(browser, url):
    """Seat the baby in the high chair, let the refrigerator's jar fall to the floor, take the Spoon from the food
    closet, dip it in the jar and hold it at the baby's mouth: the baby bites the spoonful, the Spoon comes back to the
    hand empty, and the swallow is a meal of flavor 13. A second dip fills the Spoon again and a third empties it. Once
    it has fallen to the floor, the Spoon is there after a reload, and let go gently over the open closet it goes back
    in (babyz/feeding.md#the-spoon-in-the-browser)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # The page's clock runs one update per run_for(30), as in check_kitchen.
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose, care = page.locator("#room-entry-pose"), page.locator("#baby-care")
        spoon, jar = page.locator("#spoon"), page.locator("#banana-food-jar")
        page.evaluate("""() => {
          window.feeding = [];
          for (const type of ['babyz-food-dip', 'babyz-spoon-bite', 'babyz-spoon-restore', 'babyz-meal']) {
            // The page announces a bite and a restore on the document and hands each to its Spoon (spoon.mjs).
            document.addEventListener(type, event => {
              if (event.target !== document && type !== 'babyz-food-dip') return;
              window.feeding.push([type, event.detail ?? null]);
            }, true);
          }
          // Word 0 gives four chews and one more action 433 after the bite.
          Math.random = () => 0;
        }""")

        def updates(count, until):
            for _ in range(count):
                page.clock.run_for(30)
                if until():
                    return True
            return False

        def heard(kind):
            return [detail for each, detail in page.evaluate("window.feeding") if each == kind]

        def shown_pose():
            return page.evaluate("""() => [...document.querySelectorAll('#spoon [data-spoon-pose]')]
              .filter(node => node.getAttribute('display') !== 'none').map(node => node.dataset.spoonPose)""")

        def let_go(x, y):
            # A gentle release: the hand has not moved since the previous update. The page's clock stands still
            # between updates, and with it the time of the pointer's events, so an update passes before the release.
            page.mouse.move(x, y)
            page.clock.run_for(30)
            page.mouse.up()

        # The rested load made the kept baby well with fullness 50 (storage-page.mjs restedIllness).
        expect(care).to_have_text("Fullness: 50")
        # Released with its draw point in the seat's region, the baby is seated as in check_kitchen.
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(150, 60)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#chair-drop-0")
        page.clock.run_for(30)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#chair-sit-0")
        # The refrigerator's jar, let go gently above the floor, falls and rests there on its resting frame, whose
        # rectangle, (110, 93)-(126, 109), is the jar's food rectangle.
        page.mouse.click(230, 40)
        expect(page.locator("#kitchen-fridge")).to_have_attribute("data-open", "true")
        page.mouse.move(245, 30)
        page.mouse.down()
        expect(jar).to_have_attribute("data-held", "true")
        let_go(120, 60)
        expect(jar).not_to_have_attribute("data-held", "true")
        assert updates(3, lambda: jar.get_attribute("transform") == "translate(-180 -197)"), (
            "the jar did not come to rest", jar.get_attribute("transform"))
        expect(page.locator('#banana-food-jar [data-food-frame="resting"]')).not_to_have_attribute("display", "none")
        # A press on the shut food closet opens it, and a press on the Spoon's slot puts the Spoon in the hand at its
        # ball 2.
        page.mouse.click(60, 45)
        expect(page.locator("#kitchen-closet")).to_have_attribute("data-open", "true")
        page.mouse.move(40, 20)
        page.mouse.down()
        expect(spoon).to_have_attribute("data-held", "true")
        expect(spoon).to_have_attribute("transform", "translate(40 20)")
        assert shown_pose() == ["empty"], shown_pose()
        # With ball 18 at (119, 101), inside the jar's food rectangle, the next update dips: the empty Spoon takes a
        # portion of the jar's food and shows it.
        page.mouse.move(127, 101)
        expect(spoon).to_have_attribute("transform", "translate(127 101)")
        assert updates(3, lambda: heard("babyz-food-dip")), "the Spoon did not dip"
        first_dip = [{"food": "banana-food-jar", "portion": True}]
        assert heard("babyz-food-dip") == first_dip, page.evaluate("window.feeding")
        expect(spoon).to_have_attribute("data-food", "banana-food-jar")
        expect(jar).to_have_attribute("data-taken", "1")
        assert shown_pose() == ["full-banana-food-jar"], shown_pose()
        # The hand holds the Spoon's ball 4 on the suckle ball, (150, 85). Every 7th update offers the held Spoon, the
        # seated state hands the baby to the hand-fed state, and the baby bites the spoonful 0 pixels away: the Spoon
        # loses its food and shows its bitten pose.
        page.mouse.move(156, 87)
        expect(spoon).to_have_attribute("transform", "translate(156 87)")
        assert updates(20, lambda: heard("babyz-spoon-bite")), "the baby did not bite the spoonful"
        assert heard("babyz-spoon-bite") == [{"toy": "spoon"}], page.evaluate("window.feeding")
        expect(spoon).to_have_attribute("data-food", "")
        assert shown_pose() == ["bitten"], shown_pose()
        expect(pose).to_have_attribute("href", "#spoon-bite-0")
        # The mouth lets go of the Spoon after its 15 updates, and the hand has it back empty.
        assert updates(20, lambda: heard("babyz-spoon-restore")), "the Spoon did not come back"
        assert heard("babyz-spoon-restore") == [{"toy": "spoon"}], page.evaluate("window.feeding")
        assert shown_pose() == ["empty"], shown_pose()
        expect(spoon).to_have_attribute("transform", "translate(156 87)")
        # The last chew swallows the spoonful, a meal of flavor 13.
        assert updates(40, lambda: heard("babyz-meal")), "no meal followed the bite"
        assert heard("babyz-meal") == [{"flavor": 13}], page.evaluate("window.feeding")
        expect(care).to_have_text("Fullness: 53")
        # 28 updates after its dip the Spoon dips again: empty, it takes the jar's second and last portion, and 28
        # updates later, full, it is emptied. The jar has no third portion to give.
        page.mouse.move(127, 101)
        assert updates(30, lambda: len(heard("babyz-food-dip")) == 2), "the Spoon did not dip again"
        expect(spoon).to_have_attribute("data-food", "banana-food-jar")
        expect(jar).to_have_attribute("data-taken", "2")
        assert updates(30, lambda: len(heard("babyz-food-dip")) == 3), "the full Spoon was not emptied"
        expect(spoon).to_have_attribute("data-food", "")
        assert not updates(30, lambda: len(heard("babyz-food-dip")) > 3), "the empty jar gave a portion"
        assert heard("babyz-food-dip")[1:] == [{"food": "banana-food-jar", "portion": True},
                                               {"food": "banana-food-jar", "portion": False}]
        # Let go above the floor at 100, the Spoon falls from there and meets it on the third update, and the Kitchen
        # keeps its place. A reload shows it there, empty, with the jar full again.
        let_go(100, 60)
        expect(spoon).not_to_have_attribute("data-held", "true")
        expect(spoon).to_have_attribute("transform", "translate(100 60)")
        assert updates(3, lambda: spoon.get_attribute("transform") == "translate(100 105)"), (
            "the Spoon did not come to rest", spoon.get_attribute("transform"))

        def kept_spoons():
            return [entry for entry in page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:foods'))")
                    if entry["id"] == "spoon"]

        assert kept_spoons() == [{"id": "spoon", "room": [{"at": [100, 105]}]}], kept_spoons()
        page.reload()
        expect(spoon).to_have_attribute("transform", "translate(100 105)")
        expect(spoon).not_to_have_attribute("display", "none")
        expect(spoon).to_have_attribute("data-food", "")
        assert shown_pose() == ["empty"], shown_pose()
        expect(jar).to_have_attribute("transform", "translate(-180 -197)")
        expect(jar).to_have_attribute("data-taken", "0")
        # Taken from the floor and let go gently over the open closet, the Spoon goes back in, and the Kitchen keeps
        # no Spoon.
        page.mouse.click(60, 45)
        expect(page.locator("#kitchen-closet")).to_have_attribute("data-open", "true")
        page.mouse.move(100, 105)
        page.mouse.down()
        expect(spoon).to_have_attribute("data-held", "true")
        let_go(60, 45)
        expect(spoon).to_have_count(0)
        assert kept_spoons() == [], kept_spoons()
        assert not errors, errors
    finally:
        context.close()


def table_frame(frame_id, fill, *, pickup="held-reference-", states=None):
    """An authored frame whose ball 70, in front of ball 81, lies 5 below its center."""
    extra = f' data-states="{states}"' if states else ""
    return (f'<g id="{frame_id}" data-hit-balls="[[81,0,0,12],[70,0,5,6]]" data-grab-center="0,0" '
            f'data-hold-center="0,0" data-landing-ball="0,5" data-frame-height="24" data-pickup-sequence="{pickup}"'
            f'{extra}><circle r="12" fill="{fill}"/></g>')


@contextmanager
def authored_table_server():
    """An authored Clothes Closet: a changing table whose bounds run to (140, 120) and whose sit point lies at (60, 80),
    one or two frames of each of its groups and a baby in a dirty diaper, served through the production handler as the
    Nursery is (babyz/clothing.md#the-changing-table-on-the-pages)."""
    root = Path(__file__).resolve().parents[2]
    lift = {"pickup": "table-lift-"}
    frames = [table_frame("entry-reference-0", "teal"), table_frame("held-reference-0", "purple"),
              table_frame("landing-0", "navy"), table_frame("landing-1", "green"),
              table_frame("table-drop-0", "olive", states="6,27"), table_frame("table-drop-1", "maroon"),
              table_frame("table-stretch-0", "orange", states="27,27", **lift),
              table_frame("table-428-0", "brown", states="27,27", **lift),
              table_frame("table-441-0", "pink", states="27,27", **lift), table_frame("table-441-1", "silver", **lift),
              table_frame("table-27-58-0", "gold", states="27,58", **lift),
              table_frame("table-582-0-0", "lime", states="58,58", **lift),
              table_frame("table-582-1-0", "coral", states="58,58", **lift),
              table_frame("table-582-2-0", "plum", states="58,58", **lift),
              table_frame("table-58-27-0", "khaki", states="58,27", **lift),
              table_frame("table-lift-0", "gray", states="27,6")]
    actions = {"431": ["table-drop-"], "356": ["table-stretch-"], "428": ["table-428-"], "441": ["table-441-"],
               "582": ["table-582-0-", "table-582-1-", "table-582-2-"], "429": ["table-lift-"]}
    playback = import_map((SPEECH_MODULE,)) + inline_module(root / "web/babyz/entry-playback.mjs")
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored changing table fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: 320px; touch-action: none }}
  .scene svg {{ display: block; width: 320px; height: 160px }}
</style>
<div class="scene" data-room="Clothes Closet" data-changing-table="0,0,140,120,60,80,60">
  <svg viewBox="0 0 320 160" aria-label="Clothes Closet"><rect width="320" height="160" fill="beige"/>
    <rect width="140" height="120" fill="tan"/>
    <defs>{"".join(frames)}<g id="table-actions" data-actions='{json.dumps(actions, separators=(",", ":"))}'></g></defs>
    <use id="room-entry-pose" href="#entry-reference-0" transform="translate(200 120)" data-floor-cell="320"
         data-room-floors="140"/></svg>
</div>
<output id="baby-touch"></output>
<script type="application/json" id="held-audio" data-diaper-status="1">{{}}</script>
<svg id="baby-pose" width="0" height="0"><g data-frame="0"></g></svg>
<label>Frame <input id="pose-frame" type="range" min="0" max="0" value="0"></label>
<output id="pose-number">0</output>
<button id="pose-play">Play entry</button>
{playback}
</html>
"""
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        write_hosted_nursery(page, route)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        base = handler_for(store, runtime_config={}, web_root=route,
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def check_changing_table(browser, url):
    """Lay the baby on the changing table, take its dirty diaper off, lift it off the table, which puts on a clean
    diaper, and let it go on the floor."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        # The table action chooses its variant from the script table filled during startup.
        page.add_init_script("Math.random = () => 0;")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose, audio = page.locator("#room-entry-pose"), page.locator("#held-audio")
        page.evaluate("""() => {
          window.changes = [];
          for (const type of ['babyz-resume-after-held', 'babyz-diaper']) {
            document.addEventListener(type, event => window.changes.push([type, event.detail ?? null]), true);
          }
        }""")
        # Ball 70 at (60, 65) lies within the table's bounds, so the release lays the baby there with action 431.
        page.mouse.move(200, 120)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(60, 60)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#table-drop-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-drop-1")
        # The update that finds action 431 finished starts state 3 with action 356 and ball 70 on the sit point.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-stretch-0")
        expect(pose).to_have_attribute("transform", "translate(60 75)")
        # Then action 582 behind the transition from state 27 to 58.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-27-58-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-582-0-0")
        # A press 10 below ball 70 takes the diaper off. The next update plays action 441 behind the transition back to
        # state 27 and sets status 2.
        page.mouse.move(60, 90)
        page.mouse.down()
        page.mouse.up()
        expect(page.locator("#baby-touch")).to_have_text("White Diaper taken off.")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-58-27-0")
        expect(audio).to_have_attribute("data-diaper-status", "2")
        # A press above ball 70 lifts the baby with action 429, and leaving the table puts on a clean diaper.
        page.mouse.move(60, 64)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#table-lift-0")
        expect(audio).to_have_attribute("data-diaper-status", "0")
        page.mouse.move(250, 135)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#landing-0")
        changes = page.evaluate("window.changes")
        assert changes == [["babyz-resume-after-held", {"goal": "changingTable"}], ["babyz-diaper", {"status": 2}],
                           ["babyz-diaper", {"status": 0}]], changes
        assert not errors, errors
    finally:
        context.close()


# The cry of a baby that wants off the changing table as the pose view holds it (tools/babyz/entry_animation.py,
# babyz/clothing.md#the-cry-on-the-changing-table): each of metascript 633's nine scripts plays metascript 630, which
# puts vocal action 112 or 113 on the baby's layer, and then one action.
TABLE_CRY_SCRIPTS = {
    633: [[["playAction2", 630, 1], ["playAction2", action, ["rand2", 2, 4] if script < 3 or action == 425 else 1]]
          for script, action in enumerate((356, 356, 356, 428, 425, 427, 441, 483, 582))],
    630: [[["playLayeredVocalAction3", vocal, 1, 0]] for vocal in (112, 113)]}


@contextmanager
def authored_diaper_server():
    """An authored Clothes Closet of 320 by 160 for diaper changing, served through the production handler: the
    changing table of authored_table_server with the groups of the cry on the table, metascripts 633 and 630 and the
    baby's voice, whose vocal actions 112 and 113 each say one recording after their first frame. The room holds a
    template with a dirty diaper, the model of the one a take-off gives the hand
    (babyz/clothing.md#a-garment-in-the-hand), whose 20-pixel frames put its hold anchor, (300, 300), on their middle,
    and the diaper genie of tools/babyz/diaper_genie.py with authored frames, Closed at (250, 100)-(280, 130) and
    Genie_State1 at (250, 85)-(280, 130). The genie's open slots name one recording and its close slots another."""
    root = Path(__file__).resolve().parents[2]
    width, height = 320, 160
    frames = [table_frame("entry-reference-0", "teal"), table_frame("held-reference-0", "purple"),
              table_frame("table-drop-0", "olive", states="6,27"), table_frame("table-drop-1", "maroon"),
              table_frame("table-stretch-0", "orange", states="27,27"),
              table_frame("table-441-0", "pink", states="27,27"), table_frame("table-441-1", "silver"),
              table_frame("table-27-41-0", "gold", states="27,41"), table_frame("table-425-0", "lime", states="41,41"),
              table_frame("table-41-27-0", "khaki", states="41,27")]
    actions = {"431": ["table-drop-"], "356": ["table-stretch-"], "441": ["table-441-"], "425": ["table-425-"]}
    layered = "".join(f'<g id="layered-{action}" data-frames="2" data-voice=""><g data-layer-frame="1" '
                      f'data-sound="{action}" data-script="0"></g></g>' for action in (112, 113))
    scripts = {"actions": TABLE_CRY_SCRIPTS, "frames": {}}
    opening, closing, voice = clip_sources([authored_tone(660), authored_tone(220), authored_tone(440)])
    held = {"script": {"clips": [voice], "112": [0], "113": [0]}}
    diaper = image_source(png_image(20, 20, bytes(400), ["#c0a060"]))
    model = movable_toy_element(width, height, "Dirty White Diaper", "dirty-white-diaper", "", "Clothes Closet",
                                ' data-gravity="15" data-garment="White Diaper"', 0, 0,
                                toy_frames(("RestingDirty", "GrabbedDirty", "DroppedDirty"), 290, 290, 20, diaper))
    shut, opened = (image_source(png_image(30, rows, bytes(30 * rows), [color]))
                    for rows, color in ((30, "#5070b0"), (45, "#90b0e0")))
    genie = genie_layer(f'<image data-genie-frame="Closed" x="250" y="100" width="30" height="30" href="{shut}"/>'
                        f'<image data-genie-frame="Genie_State1" x="250" y="85" width="30" height="45" '
                        f'href="{opened}" display="none"/>', width, height)
    modules = import_map((SPEECH_MODULE,)) + "".join(inline_module(root / "web/babyz" / name)
                                                       for name in ("intercom.mjs", "entry-playback.mjs"))
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored diaper changing fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {width}px; height: {height}px; touch-action: none }}
  .scene > svg {{ position: absolute; inset: 0; width: 100%; height: 100% }}
  .scene .movable-toy, .scene .diaper-genie {{ pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
</style>
<div class="scene" data-room="Clothes Closet" data-changing-table="0,0,140,120,60,80,60">
  <svg viewBox="0 0 {width} {height}" aria-label="Clothes Closet"><rect width="{width}" height="{height}" fill="beige"/>
    <rect width="140" height="120" fill="tan"/>
    <defs>{"".join(frames)}<g id="table-actions" data-actions='{json.dumps(actions, separators=(",", ":"))}'></g></defs>
    <use id="room-entry-pose" href="#entry-reference-0" transform="translate(200 120)" data-floor-cell="{width}"
         data-room-floors="140"/></svg>
  {genie}
  <template data-toy-models="">{model}</template>
</div>
<output id="baby-touch"></output>
<svg width="0" height="0" aria-hidden="true"><defs>{layered}
  <g id="baby-voice" data-babble="{",".join(map(str, BABBLE_ACTIONS))}"></g>
  <g id="baby-scripts" data-scripts="{escape(json.dumps(scripts))}"></g></defs></svg>
<svg id="baby-pose" width="0" height="0"><g data-frame="0"></g></svg>
<label>Frame <input id="pose-frame" type="range" min="0" max="0" value="0"></label>
<output id="pose-number">0</output>
<button id="pose-play">Play entry</button>
<script type="application/json" id="held-audio" data-diaper-status="1">{json.dumps(held)}</script>
<script>{play_foley("Clothes Closet")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);</script>
{BABY_VOICE_LISTENER}
{genie_scripts({"clips": [opening, closing], "open": [0, 0, 0, 0], "close": [1, 1, 1]})}
{modules}
</html>
"""
    with served_page(page) as url:
        yield url


def check_diaper_changing(browser, url):
    """Lay the baby on the changing table and take its dirty diaper off, which puts the diaper in the hand. Carried
    over the diaper genie it opens the genie, and a gentle release there throws it away with the room's record of it.
    Then open and shut the genie with a press, Enter and Space, let the baby cry once it wants off the table, and
    reload, which shows the genie as it was left (babyz/clothing.md#the-diaper-genie-on-the-pages)."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Script 4 of action 633 and script 1 of action 630 both use the initial table.
        page.add_init_script(PLAY_LOG + "\nMath.random = () => 52 / 32768;")
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose, genie = page.locator("#room-entry-pose"), page.locator("#diaper-genie")
        copy = page.locator("#clothes-closet-dirty-white-diaper-closet-1")
        page.evaluate("""() => {
          window.heard = [];
          window.voices = [];
          for (const type of ['babyz-closet-take', 'babyz-garment-pickup', 'babyz-garment-drop',
                              'babyz-diaper-genie-open', 'babyz-genie-drop', 'babyz-diaper-genie-close',
                              'babyz-diaper']) {
            document.addEventListener(type, () => window.heard.push(type), true);
          }
          document.addEventListener('babyz-baby-voice', event => window.voices.push(event.detail), true);
        }""")
        opening, closing = page.evaluate("""() => JSON.parse(document.getElementById('diaper-genie-audio').textContent)
          .clips.map(clip => new URL(clip, location.href).href)""")
        voice = page.evaluate("""() => new URL(JSON.parse(document.getElementById('held-audio').textContent)
          .script.clips[0], location.href).href""")
        shown = """() => Array.from(document.querySelectorAll('#diaper-genie [data-genie-frame]'))
          .filter(frame => !frame.hasAttribute('display')).map(frame => frame.dataset.genieFrame)"""
        toys = "() => JSON.parse(localStorage.getItem('babyz:Clothes Closet:toys'))"
        record = "() => localStorage.getItem('babyz:Clothes Closet:toy:clothes-closet-dirty-white-diaper-closet-1')"
        # Ball 70 at (60, 65) lies within the table's bounds, so the release lays the baby there with action 431. The
        # update that finds it finished starts state 3, which plays action 356 and draws a wait of rand2(15, 60) = 28
        # seconds, and counts that update as its first.
        page.mouse.move(200, 120)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(60, 60)
        page.mouse.up()
        expect(pose).to_have_attribute("href", "#table-drop-0")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#table-stretch-0")
        # A press 10 below ball 70 takes the dirty diaper off, and the hand takes a copy of the room's dirty
        # diaper, which the room keeps among its copies.
        page.mouse.move(60, 90)
        page.mouse.down()
        expect(page.locator("#baby-touch")).to_have_text("White Diaper taken off.")
        expect(copy).to_have_attribute("aria-pressed", "true")
        assert page.evaluate(toys) == {"away": [], "copies": ["clothes-closet-dirty-white-diaper-closet-1"]}
        # The diaper hangs from its middle, so its draw point is the hand's. Carried into the shut genie's Closed,
        # widened by 5 on each side and 90 below, it opens the genie.
        page.mouse.move(265, 113, steps=5)
        expect(genie).to_have_attribute("aria-pressed", "true")
        assert page.evaluate(shown) == ["Genie_State1"]
        # The update after the take-off plays action 441 and sets status 2. Let go after a pause, so that the hand's
        # last two samples lie less than 30 pixels apart, the diaper goes into the genie, which shuts, and leaves the
        # room with its record.
        page.wait_for_timeout(100)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-441-0")
        page.mouse.move(265, 115)
        page.wait_for_timeout(100)
        page.mouse.up()
        expect(copy).to_have_count(0)
        expect(genie).to_have_attribute("aria-pressed", "false")
        assert page.evaluate(shown) == ["Closed"]
        assert page.evaluate(toys) is None
        assert page.evaluate(record) is None
        heard = page.evaluate("window.heard")
        assert heard == ["babyz-closet-take", "babyz-garment-pickup", "babyz-diaper-genie-open", "babyz-diaper",
                         "babyz-genie-drop", "babyz-diaper-genie-close"], heard
        # With the hand empty, a press opens the genie, and Enter and Space shut and open it while it has the focus.
        page.mouse.click(265, 115)
        expect(genie).to_have_attribute("aria-pressed", "true")
        genie.focus()
        page.keyboard.press("Enter")
        expect(genie).to_have_attribute("aria-pressed", "false")
        page.keyboard.press("Space")
        expect(genie).to_have_attribute("aria-pressed", "true")
        plays = page.evaluate("window.plays")
        assert plays == [opening, closing, opening, closing, opening], plays
        # The baby wants out at the first completed action after 28 x 14 = 392 updates on the table. Until then each
        # update ends action 356 and plays it again, after the rest of action 441, and the baby says nothing.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#table-441-1")
        page.clock.run_for(30 * 389)
        expect(pose).to_have_attribute("href", "#table-stretch-0")
        assert page.evaluate("window.voices") == []
        # At the 393rd update the 75 percent chance starts metascript 633. Its script 13 % 9 = 4 plays metascript 630,
        # whose script 13 % 2 = 1 puts vocal action 113 on the baby's layer, and then action 425 rand2(2, 4) = 3 times
        # in state 41. The vocal action's recording goes out as the baby's voice. At 633's end the 20 percent chance
        # stops the cry with action 356, and the next completed action cries again.
        cry = []
        for _ in range(7):
            page.clock.run_for(30)
            cry.append(pose.get_attribute("href"))
        assert cry == ["#table-27-41-0", "#table-425-0", "#table-425-0", "#table-425-0", "#table-41-27-0",
                       "#table-stretch-0", "#table-27-41-0"], cry
        assert page.evaluate("window.voices") == ["113"]
        assert page.evaluate("window.plays")[5:] == [voice]
        # The room keeps the genie's state, and a reload shows it open, without its sound.
        assert page.evaluate("() => localStorage.getItem('babyz:Clothes Closet:genie')") == "1"
        page.reload()
        expect(genie).to_have_attribute("aria-pressed", "true")
        assert page.evaluate(shown) == ["Genie_State1"]
        assert opening not in page.evaluate("window.plays")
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


def check_goal_manager(browser, url):
    """With the reach in the pose view, the floor's updates run the goal manager: the hand-off draws the goal, whose
    plan starts its action from the baby's script queue, one frame an update."""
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
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          // The landing ends in state 3. Action 2 behind transition 286 runs from state 3 to 24, and a reach frame
          // makes the page keep the baby on the floor.
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states] of [['planner-0', 'orange', '3,24'], ['planner-1', 'olive', null],
                                            ['reach-0', 'gray', '30,30']]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            if (states) frame.dataset.states = states;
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
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        page.clock.run_for(29)
        assert page.evaluate("window.goals") == []
        # The hand-off update deletes the entry's goal, draws Babble and shows its action's first frame.
        page.clock.run_for(1)
        expect(pose).to_have_attribute("href", "#planner-0")
        assert page.evaluate("window.goals") == ["babble"]
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#planner-1")
        # The update that finds the action at its end plays it again, as Babble does for its first 5 seconds.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#planner-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#planner-1")
        assert page.evaluate("window.goals") == ["babble"]
        # A second landing ends Babble, whose Execute marked it, and draws the idle goal for word 819, 204 of 451.
        page.evaluate("() => { Math.random = () => 819 / 32768; }")
        page.mouse.move(160, 150)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.up()
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#landing-1")
        assert page.evaluate("window.goals") == ["babble", "idle"]
        # Without the idle goal's metascripts in the pose view its action 10 plays nothing, so the next update ends the
        # plan and draws the idle goal again.
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        assert page.evaluate("window.goals") == ["babble", "idle", "idle"]
    finally:
        context.close()


# The idle goal's metascripts as tools/babyz/entry_animation.py metascripts reads them from the game's scripts, and
# the groups the pose view gives the sitting actions 1, 2 and 3 (babyz/autonomous-play.md#metascripts).
IDLE_SCRIPTS = {
    "actions": {
        10: [[["cueCode1", 23], ["playAction2", 11, 1], ["playActionStore2", 9, 1],
              ["playActionRecall2", 9, ["rand2", 1, 2]]]],
        9: [[["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", 15, ["rand2", 1, 3]],
             ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", 3, 1], ["cueCode1", 23],
             ["playAction2", 3, 1], ["endBlock0"], ["endBlock0"]],
            *[[["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", action, 1], ["endBlock0"],
               ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", action, 1], ["cueCode1", 23],
               ["playAction2", action, 1], ["endBlock0"]] for action in (2, 1, 3)]],
        11: [[["lookAtUser0"], ["setFudgerTarget2", 5, 0]],
             [["lookAtUser0"], ["setFudgerTarget2", 5, ["rand2", -25, 25]]],
             [["lookAtRandomPtEyes0"], ["setFudgerTarget2", 3, ["rand2", -35, 35]],
              ["setFudgerTarget2", 4, ["rand2", -25, 25]]]],
        12: [[["setFudgerTarget2", 16, 100], ["setFudgerTarget2", 15, 100]]],
    },
    "frames": {2: "idle-sit-", 1: "idle-2-", 3: "idle-4-"},
}


def seed_script_table(page, words=()):
    """Seed the authored baby's 150 script words at startup. The starting index and unused words are zero."""
    page.add_init_script("""(() => {
      const words = """ + json.dumps(words) + """;
      const random = Math.random;
      Math.random = () => (words.shift() ?? 0) / 32768;
      window.addEventListener("load", () => { Math.random = random; }, {once: true});
    })()""")


def check_idle_goal(browser, url):
    """The idle goal goes on past its first action: its metascripts play the sitting actions one frame an update, and
    the plan ends when they end."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        seed_script_table(page, [0, 0, 8])
        # The playback reads the metascripts once, when it binds the baby, so the served page carries them.
        scripts = f'<svg hidden><g id="baby-scripts" data-scripts="{escape(json.dumps(IDLE_SCRIPTS))}"></g></svg>'

        def with_scripts(route):
            response = route.fetch()
            body = response.text().replace('<output id="baby-touch"></output>',
                                           '<output id="baby-touch"></output>' + scripts, 1)
            headers = {key: value for key, value in response.headers.items()
                       if key.lower() not in ("content-encoding", "content-length")}
            route.fulfill(response=response, headers=headers, body=body)

        page.route(url, with_scripts)
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        assert page.evaluate("Boolean(document.getElementById('baby-scripts'))")
        page.evaluate("""() => {
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          // The landing ends in state 3. The transitions between states 3 and 2, the sitting action 1 in state 2, action
          // 2 from state 3 and a reach frame that keeps the baby on the floor.
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states] of [['idle-3-2-0', 'orange', '3,2'], ['idle-2-0', 'olive', '2,2'],
                                            ['idle-2-3-0', 'maroon', '2,3'], ['planner-0', 'gray', '3,24'],
                                            ['reach-0', 'silver', '30,30']]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            frame.dataset.states = states;
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          window.goals = [];
          document.addEventListener('babyz-resume-after-held', event => window.goals.push(event.detail.goal));
          Math.random = () => 0;
        }""")
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        # Word 819 draws the idle goal, 204 of 451. The script table supplies actions 10, 11 and the third script
        # of 9. The separate loop and chance draws play it once behind the transition from state 3.
        page.evaluate("""() => {
          window.words = [819, 0, 120, 0, 0, 116, 1004, 0, 0];
          Math.random = () => (window.words.length ? window.words.shift() : 0) / 32768;
        }""")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#idle-3-2-0")
        assert page.evaluate("window.goals") == ["idle"]
        # Its chance fails for word 120, and the recall plays the stored script once more (words 0 and 0).
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#idle-2-0")
        assert page.evaluate("window.words") == [116, 1004, 0, 0]
        # Word 116 passes the chance: action 1, the cue and action 1 again. The update that finds the script at its
        # end ends the plan and draws LookAroundAtToys (word 1004), which in a room without toys looks at a random
        # point (words 0 and 0) and plays action 2 behind the transition from state 2 to 3.
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#idle-2-0")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#idle-2-3-0")
        assert page.evaluate("window.goals") == ["idle", "lookAroundAtToys"]
        assert page.evaluate("window.words") == []
    finally:
        context.close()


# The crawl's groups as the pose view gives them where it holds the crawl (tools/babyz/entry_animation.py CRAWL_GROUPS):
# each frame's id, fill, the states of a group's first frame and the point of its glue ball, the first and the last
# frame of each lap 8 pixels apart as frames 670 and 682 (babyz/autonomous-play.md#the-crawl).
CRAWL_FRAMES = (("idle-3-4-0", "orange", "3,4", "7,-26"), ("idle-4-5-0", "olive", "4,5", "7,-26"),
                ("idle-4-5-1", "olive", None, "5,-20"), ("idle-crawl-0-0", "maroon", "5,5", "5,-20"),
                ("idle-crawl-0-1", "maroon", None, "5,-12"), ("idle-crawl-2-0", "navy", "5,5", "5,-20"),
                ("idle-crawl-2-1", "navy", None, "5,-12"))


def check_crawl(browser, url):
    """The idle goal's crawl on the floor, with the random source fixed: the baby crawls a few updates, moving 8 pixels
    from lap to lap, and a press lifts it mid-crawl and letting it go lands it."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        seed_script_table(page, [0, 0, 0, 0, 0, 8])
        crawl_scripts = {**IDLE_SCRIPTS, "variants": {15: ["idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-"]}}
        scripts = f'<svg hidden><g id="baby-scripts" data-scripts="{escape(json.dumps(crawl_scripts))}"></g></svg>'

        def with_scripts(route):
            response = route.fetch()
            body = response.text().replace('<output id="baby-touch"></output>',
                                           '<output id="baby-touch"></output>' + scripts, 1)
            headers = {key: value for key, value in response.headers.items()
                       if key.lower() not in ("content-encoding", "content-length")}
            route.fulfill(response=response, headers=headers, body=body)

        page.route(url, with_scripts)
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        page.evaluate("""frames => {
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          // The landing ends in state 3, and a reach frame keeps the baby on the floor. The crawl's frames carry their
          // glue ball and the paws.
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states, glue] of [...frames, ['reach-0', 'silver', '30,30', null]]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            if (states) frame.dataset.states = states;
            else delete frame.dataset.states;
            if (glue) {
              Object.assign(frame.dataset, {glueBall: glue, paws: '0,0 0,0 0,0 0,0',
                                            pickupSequence: 'held-reference-'});
            }
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          Math.random = () => 0;
        }""", [list(frame) for frame in CRAWL_FRAMES])
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        # Idle stores action 9's first script, then crawls twice (word 4). The script table selects the first
        # and third crawl. The chance fails (word 120), and the recall crawls once with the first script.
        page.evaluate("""() => {
          window.words = [819, 0, 4, 120, 0, 0, 0];
          Math.random = () => (window.words.length ? window.words.shift() : 0) / 32768;
        }""")
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#idle-3-4-0")
        place = pose.get_attribute("transform")
        shown = []
        for _ in range(4):
            page.clock.run_for(30)
            shown.append(pose.get_attribute("href"))
        assert shown == ["#idle-4-5-0", "#idle-4-5-1", "#idle-crawl-0-0", "#idle-crawl-0-1"], shown
        assert pose.get_attribute("transform") == place
        x, y = (float(value) for value in place[len("translate("):-1].split())
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#idle-crawl-2-0")
        expect(pose).to_have_attribute("transform", f"translate({x:g} {y + 8:g})")
        page.clock.run_for(60)
        expect(pose).to_have_attribute("href", "#idle-crawl-0-0")
        expect(pose).to_have_attribute("transform", f"translate({x:g} {y + 16:g})")
        assert page.evaluate("window.words") == []
        # A press on the crawling baby, on the ball nearest its pickup center, lifts it, and letting it go lands it.
        grab = page.evaluate("""() => {
          const pose = document.getElementById('room-entry-pose');
          const frame = document.getElementById(pose.getAttribute('href').slice(1));
          const [gx, gy] = frame.dataset.grabCenter.split(',').map(Number);
          const [, bx, by] = JSON.parse(frame.dataset.hitBalls)
            .reduce((best, ball) => Math.hypot(ball[1] - gx, ball[2] - gy) < Math.hypot(best[1] - gx, best[2] - gy)
              ? ball : best);
          const point = pose.ownerSVGElement.createSVGPoint();
          [point.x, point.y] = [bx, by];
          const screen = point.matrixTransform(pose.getScreenCTM());
          return [screen.x, screen.y];
        }""")
        page.mouse.move(*grab)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
    finally:
        context.close()


# A live baby whose crawl moves it by its turn, as the baby's own does (babyz/autonomous-play.md#the-crawl): two balls,
# the glue ball 0 and ball 1 above it, in a gray palette, under an after-tilt of -32. A lap's last frame, 31, has the
# balls 8 units deeper than its first, 30, so that MoveFrameRectBall moves the baby 6 pixels down from lap to lap at
# turn 0, 7 up at turn 128 and 8 sideways at 64 and -64, to the left at 64. The pose view lists the groups of both
# crawl scripts for the page to make, with the pickup.
TURN_BABY = {
    **LIVE_BABY, "actorTilt": {"base": -32, "referenceBall": -1},
    "balls": [{**ball, "diameter": 16} for ball in LIVE_BABY["balls"]],
    "frames": {"30": {"frame": [[0, 0, 0, 0, 0, 0], [0, -24, 0, 0, 0, 0]]},
               "31": {"frame": [[0, 0, -8, 0, 0, 0], [0, -24, -8, 0, 0, 0]]}},
    "groups": [[f"idle-crawl-{script}-{index}", 30 + index,
                {"data-pickup-sequence": "held-reference-", **({"data-states": "5,5"} if not index else {})}]
               for script in (0, 2) for index in (0, 1)],
    "ballPoints": {"data-landing-ball": 1, "data-grab-center": 0, "data-glue-ball": 0, "data-paws": [0, 0, 0, 0]}}
# The groups a page that holds the crawl holds as well for the other actions of the idle goal, Babble and
# LookAroundAtToys (tools/babyz/entry_animation.py): the sitting actions 2, 1 and 3 and the transitions between their
# states (IDLE_GROUPS but the lifts), action 2 from another state than 24 behind transition 286 ("planner-") and the
# reach's transition from state 24 to 3. Each frame's id, fill and the states of its group.
SITTING_FRAMES = (("idle-sit-0", "purple", "24,24"), ("planner-0", "gray", "3,24"), ("reach-24-3-0", "green", "24,3"),
                  ("idle-3-2-0", "coral", "3,2"), ("idle-2-0", "khaki", "2,2"), ("idle-2-3-0", "brown", "2,3"),
                  ("idle-4-0", "indigo", "4,4"), ("idle-4-3-0", "lime", "4,3"), ("idle-2-4-0", "aqua", "2,4"),
                  ("idle-4-2-0", "fuchsia", "4,2"))


def check_turn_back(browser, url):
    """The idle goal's crawl drawn live, with the random source fixed: a baby crawling down to the room's bottom edge
    turns to face into the room, turn 128, and crawls back up, and after many more goals, whose prepared frames it shows
    at turn 0, it is still in the room (babyz/autonomous-play.md#turning-back-into-the-room)."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        seed_script_table(page, [0, 0, 0, 0, 0, 8])
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        crawl_scripts = {**IDLE_SCRIPTS, "variants": {15: ["idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-"]}}
        scripts = f'<svg hidden><g id="baby-scripts" data-scripts="{escape(json.dumps(crawl_scripts))}"></g></svg>'

        def with_scripts(route):
            response = route.fetch()
            body = response.text().replace('<output id="baby-touch"></output>',
                                           '<output id="baby-touch"></output>' + scripts, 1)
            headers = {key: value for key, value in response.headers.items()
                       if key.lower() not in ("content-encoding", "content-length")}
            route.fulfill(response=response, headers=headers, body=body)

        page.route(url, with_scripts)
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        # The transitions of the crawl's path stay prepared, as in check_crawl, and so does the way back to state 4. The
        # goals after the turn back play the other actions of SITTING_FRAMES as the words go round, prepared here too.
        page.evaluate("""frames => {
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states, glue] of [...frames, ['idle-5-4-0', 'teal', '5,4', '0,0'],
                                                  ['reach-0', 'silver', '30,30', null]]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            if (states) frame.dataset.states = states;
            else delete frame.dataset.states;
            if (glue) {
              Object.assign(frame.dataset, {glueBall: glue, paws: '0,0 0,0 0,0 0,0',
                                            pickupSequence: 'held-reference-'});
            }
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          Math.random = () => 0;
        }""", [list(frame) for frame in CRAWL_FRAMES if not frame[0].startswith("idle-crawl-")]
           + [[*frame, None] for frame in SITTING_FRAMES])
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        # The idle goal crawls as in check_crawl, and the words go round again for every goal after it.
        page.evaluate("""() => {
          const words = [819, 0, 4, 120, 0, 0, 0];
          let next = 0;
          Math.random = () => words[next++ % words.length] / 32768;
        }""")

        def rect():
            # The baby's frame rectangle in the room: its drawn balls plus five pixels about its model origin.
            return page.evaluate("""() => {
              const pose = document.getElementById('room-entry-pose');
              const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(pose.getAttribute('transform')).map(Number);
              const balls = JSON.parse(document.getElementById(pose.getAttribute('href').slice(1)).dataset.hitBalls);
              const side = (pick, axis, sign) => pick(...balls.map(b => b[axis] + sign * b[3])) + sign * 5;
              return [side(Math.min, 1, -1) + x, side(Math.min, 2, -1) + y, side(Math.max, 1, 1) + x,
                      side(Math.max, 2, 1) + y];
            }""")

        for _ in range(4):
            page.clock.run_for(30)
            if pose.get_attribute("href") == "#idle-crawl-0-0":
                break
        expect(pose).to_have_attribute("href", "#idle-crawl-0-0")
        # The baby crawls at the bottom edge: its rectangle, 41 pixels high, ends 7 pixels above the room's bottom, so
        # the next update turns it toward the line above it, turn 128, drops the rest of the lap and shows the first
        # frame of the crawl pushed without its transition, with its glue ball where the frame before had it.
        x = float(pose.get_attribute("transform")[len("translate("):-1].split()[0])
        page.evaluate(f"document.getElementById('room-entry-pose').setAttribute('transform', 'translate({x:g} 300)')")
        assert rect()[3] == 313, rect()
        glue_point = """() => {
          const pose = document.getElementById('room-entry-pose');
          const [x, y] = pose.getAttribute('transform').slice('translate('.length, -1).split(' ').map(Number);
          const frame = document.getElementById(pose.getAttribute('href').slice(1));
          const [gx, gy] = frame.dataset.glueBall.split(',').map(Number);
          return [x + gx, y + gy];
        }"""
        glued = page.evaluate(glue_point)
        page.clock.run_for(30)
        assert pose.get_attribute("href") in ("#idle-crawl-0-0", "#idle-crawl-2-0"), pose.get_attribute("href")
        expect(pose).to_have_attribute("data-turn", "128")
        assert page.evaluate(glue_point) == glued, (page.evaluate(glue_point), glued)
        page.clock.run_for(30)
        assert pose.get_attribute("href").startswith("#idle-crawl-"), pose.get_attribute("href")
        expect(pose).to_have_attribute("data-turn", "128")
        # Many goals later the baby is still in the room, and it has shown the prepared frames of theirs at turn 0
        # (entry-playback.mjs pop).
        page.evaluate("""() => {
          window.prepared = [];
          document.addEventListener('babyz-baby-frame', ({detail: {place}}) => {
            const id = place.getAttribute('href').slice(1);
            if (document.getElementById(id).dataset.liveFrame === undefined) {
              window.prepared.push([id, place.getAttribute('data-turn')]);
            }
          });
        }""")
        for _ in range(300):
            page.clock.run_for(30)
        left, top, right, bottom = rect()
        assert left < 320 and top < 320 and right > 0 and bottom > 0, (left, top, right, bottom)
        assert not errors, errors
        prepared = page.evaluate("window.prepared")
        assert prepared and all(turn == "0" for _, turn in prepared), prepared
    finally:
        context.close()


# A live baby that holds the walk toward a toy and the spins as the pose view gives them
# (tools/babyz/entry_animation.py walk_groups and spin_script): the transitions to state 26 and back through state 23,
# one frame each, the two scripts of action 432, two frames each, and the spins, actions 363 and 364, five frames each.
# TURN_BABY's frames stand in for all of them. A lap of the walk ends in frame 31, whose glue ball lies 8 units deeper
# than in frame 30, so the lap after it moves the baby 7 pixels up at turn 128. The first frame of each script of the
# walk and of each spin carries the mark of a frame the queue reads for the alignment only, and every frame the points
# of the balls that stand in for the pivot balls 71 and 72 and the belly.
WALK_BABY = {
    **TURN_BABY,
    "groups": [
        *[[f"walk-{start}-{end}-0", 30, {"data-states": f"{start},{end}", "data-pickup-sequence": "held-reference-"}]
          for start, end in ((3, 23), (4, 23), (23, 26), (26, 23), (23, 4))],
        *[[f"walk-432-{script}-{index}", 30 + index,
           {"data-pickup-sequence": "held-reference-",
            **({"data-states": "26,26", "data-align": ""} if not index else {})}]
          for script in (0, 1) for index in (0, 1)],
        *[[f"spin-{action}-{index}", 30,
           {"data-pickup-sequence": "held-reference-",
            **({"data-states": "4,4", "data-align": ""} if not index else {})}]
          for action in (363, 364) for index in range(5)]],
    "ballPoints": {"data-landing-ball": 1, "data-grab-center": 0, "data-glue-ball": 0, "data-pivots": [0, 1, 0]}}
# The scripts of that baby: the walk's rotation aims from its first frame on, and a spin's from its third frame to its
# fifth, about the pivot ball it sets before the third.
PLAY_START = datetime(2026, 1, 1, tzinfo=timezone.utc)
WALK_SCRIPTS = {
    **IDLE_SCRIPTS,
    "spins": {363: {"group": "spin-363-", "aim": [2, 4], "pivot": [2, 71]},
              364: {"group": "spin-364-", "aim": [2, 4], "pivot": [2, 72]}},
    "pivotBalls": [71, 72, 4],
    "walk": {"groups": [{"group": "walk-432-0-", "aim": [0, 2]}, {"group": "walk-432-1-", "aim": [0, 2]}],
             "aimBall": 4}}


def check_walk(browser, url):
    """The goal that plays with a toy, with the random source fixed: the baby walks with action 432 behind the
    transitions through state 23, a baby outside the room turns toward the toy at once, the walk ends within reach of
    the toy, and the babble that follows spins the baby back to the player (babyz/autonomous-play.md#walking-toward-a-toy,
    #turning-in-place)."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        seed_script_table(page)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        scripts = f'<svg hidden><g id="baby-scripts" data-scripts="{escape(json.dumps(WALK_SCRIPTS))}"></g></svg>'

        def with_scripts(route):
            response = route.fetch()
            body = response.text().replace('<output id="baby-touch"></output>',
                                           '<output id="baby-touch"></output>' + scripts, 1)
            headers = {key: value for key, value in response.headers.items()
                       if key.lower() not in ("content-encoding", "content-length")}
            route.fulfill(response=response, headers=headers, body=body)

        page.route(url, with_scripts)
        start = PLAY_START
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        # The landing ends in state 3 and a reach frame keeps the baby on the floor, as in check_crawl. The babble's
        # action 2 and the transitions to it stay prepared (SITTING_FRAMES).
        page.evaluate("""frames => {
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states] of [...frames, ['reach-0', 'silver', '30,30']]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            frame.dataset.states = states;
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          // A pose view that holds the walk gives every frame, prepared or live, the points of its glue ball and of
          // the pivot balls (tools/babyz/pose_preview.py): state 33 measures the reach from the chest of the frame
          // shown, which is the landing's last when the walk starts.
          for (const frame of landing.parentNode.querySelectorAll('[data-hit-balls]')) {
            frame.dataset.glueBall ??= '0,0';
            frame.dataset.pivots ??= '0,0 0,0 0,0';
          }
          window.goals = [];
          document.addEventListener('babyz-resume-after-held', event => window.goals.push(event.detail.goal));
          Math.random = () => 0;
        }""", [list(frame) for frame in SITTING_FRAMES])
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        # The first draw of the release is the turn the baby lands at, rand2(-10, 10), and word 40, a 10, gives 0.
        page.evaluate("() => { const words = [40]; Math.random = () => (words.shift() ?? 0) / 32768; }")
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        expect(page.locator("#babyz-storage")).to_have_attribute("data-brain3", "0")
        assert int(page.locator("#babyz-storage").get_attribute("data-energy")) >= 11

        def place():
            return [float(value) for value in pose.get_attribute("transform")[len("translate("):-1].split()]

        # A movable toy shown in the room, 20 pixels square, 20 pixels above the baby's place.
        # The baby's energy, fullness and health pass the filter. It draws for its match, for the shelf's
        # toys and for the toy (words 0). Word 1804, a 451 of the 503, passes the babble, the idle goal and
        # LookAroundAtToys and draws the goal. Word 80, a 20, selects the pick-up plan, word 200, a 50, asks for no
        # sound, word 40, a 10, leaves the baby standing, and every draw after them is 0. The page lists the frames
        # it shows with the turn of each.
        x, y = place()
        toy_y = y - 20
        page.evaluate("""([x, y]) => {
          document.querySelector('.scene').insertAdjacentHTML('beforeend',
            `<svg class="movable-toy" style="position:absolute;width:0;height:0;pointer-events:none">` +
            `<g id="walk-toy" data-toy-kind="ball" data-draw-rect="-10,-10,10,10" transform="translate(${x} ${y})">` +
            `<circle r="10"/></g></svg>`);
          window.shown = [];
          document.addEventListener('babyz-baby-frame', ({detail: {place, read}}) => {
            if (read === undefined) window.shown.push([place.getAttribute('href').slice(1),
                                                       Number(place.getAttribute('data-turn') ?? 0)]);
          });
          const words = [0, 0, 0, 1804, 80, 200, 40];
          Math.random = () => (words.length ? words.shift() : 0) / 32768;
        }""", [x, toy_y])
        # The walk's action follows the transitions from the landing's state 3 to state 23 and on to 26, and its first
        # frame is read for the alignment only.
        for _ in range(3):
            page.clock.run_for(30)
        shown = [frame for frame, _ in page.evaluate("window.shown")]
        assert shown == ["walk-3-23-0", "walk-23-26-0", "walk-432-0-1"], shown
        assert page.evaluate("window.goals") == ["playWithSprite"], page.evaluate("window.goals")
        # A baby whose rectangle lies below the room turns toward the toy straight above it at once, turn 128 either
        # way round, and walks up, 7 pixels a lap, until its chest lies within the reach, which is 14 pixels for a baby
        # that faces away from the player.
        page.evaluate(f"document.getElementById('room-entry-pose').setAttribute('transform', 'translate({x:g} 360)')")
        page.clock.run_for(30)
        assert abs(float(pose.get_attribute("data-turn"))) > 126, pose.get_attribute("data-turn")
        heights = [place()[1]]
        for _ in range(60):
            page.clock.run_for(30)
            if not pose.get_attribute("href").startswith("#walk-432-"):
                break
            heights.append(place()[1])
        # The update that finds the baby within reach ends the goal beside the toy, as the page does not play the
        # pick-up, and draws the babble, which finds the baby turned away: it spins back to the player behind the
        # transitions from state 26 to the spins' state 4.
        expect(pose).to_have_attribute("href", "#walk-26-23-0")
        assert len(set(heights)) > 5, heights
        assert all(after <= before for before, after in zip(heights[1:], heights[2:])), heights
        assert abs(place()[0] - x) <= 1 and toy_y < heights[-1] <= toy_y + 25, (place(), heights, toy_y)
        assert abs(float(pose.get_attribute("data-turn"))) > 96, pose.get_attribute("data-turn")
        for _ in range(200):
            page.clock.run_for(30)
            if not pose.get_attribute("href").startswith(("#walk-", "#spin-")):
                break
        # The spins turn the baby until its turn lies from -30 to 30, and the babble's action then plays from state 4,
        # prepared and so at turn 0.
        expect(pose).to_have_attribute("href", "#idle-4-3-0")
        expect(pose).to_have_attribute("data-turn", "0")
        assert page.evaluate("window.goals") == ["playWithSprite", "babble"], page.evaluate("window.goals")
        shown = page.evaluate("window.shown")
        spins = [turn for frame, turn in shown if frame.startswith("spin-36")]
        assert spins and abs(spins[-1]) <= 30, shown
        assert [frame for frame, _ in shown if frame.startswith("walk-2")] == ["walk-23-26-0", "walk-26-23-0",
                                                                                "walk-23-4-0"], shown
        assert not errors, errors
    finally:
        context.close()


# WALK_BABY with the pick-up as the pose view gives it (tools/babyz/entry_animation.py pick_groups): action 247, five
# frames from state 4 to 17, the first read for the alignment only, cue 2 on the second and cue 3 on the fourth, and
# the transition from state 17 back to 4. Every frame also carries the points of the balls that stand in for ball 119,
# where the baby holds a toy, and ball 120, which it measures the toy from: the model's first ball.
PICK_BABY = {
    **WALK_BABY,
    "groups": [
        *WALK_BABY["groups"],
        *[[f"pick-247-{index}", 30,
           {"data-pickup-sequence": "held-reference-", **({"data-states": "4,17", "data-align": ""} if not index else {}),
            **({"data-cue-mask": str(1 << {1: 2, 3: 3}[index])} if index in (1, 3) else {})}]
          for index in range(5)],
        ["pick-17-4-0", 30, {"data-states": "17,4", "data-pickup-sequence": "held-reference-"}]],
    "ballPoints": {**WALK_BABY["ballPoints"], "data-pivots": [0, 1, 0, 0, 0]}}
PICK_SCRIPTS = {**WALK_SCRIPTS, "pivotBalls": [71, 72, 4, 119, 120],
                "pickUp": {"groups": {247: "pick-247-"}, "holdBall": 119, "measureBall": 120}}


def check_pick_up(browser, url):
    """The pick-up, with the random source fixed: a baby beside the toy it wants plays action 247 behind the transitions
    to state 4, takes the toy in the update that shows the frame after cue 2's, carries it by the ball it holds it at,
    and lets it go when the goal ends (babyz/toys.md#playing-with-the-toy)."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 360, "height": 360})
    try:
        page = context.new_page()
        seed_script_table(page)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        scripts = f'<svg hidden><g id="baby-scripts" data-scripts="{escape(json.dumps(PICK_SCRIPTS))}"></g></svg>'

        def with_scripts(route):
            response = route.fetch()
            body = response.text().replace('<output id="baby-touch"></output>',
                                           '<output id="baby-touch"></output>' + scripts, 1)
            headers = {key: value for key, value in response.headers.items()
                       if key.lower() not in ("content-encoding", "content-length")}
            route.fulfill(response=response, headers=headers, body=body)

        page.route(url, with_scripts)
        start = PLAY_START
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))
        pose = page.locator("#room-entry-pose")
        # The room and the prepared frames of check_walk. Every frame carries the points of the five balls the pose
        # view of a pick-up gives: the baby measures the toy from ball 120 of the frame shown, the landing's last.
        page.evaluate("""frames => {
          const room = document.getElementById('room-entry-pose').ownerSVGElement;
          room.setAttribute('viewBox', '0 0 320 320');
          room.style.height = '320px';
          const landing = document.getElementById('landing-1');
          document.getElementById('landing-0').dataset.states = '6,3';
          for (const [id, fill, states] of [...frames, ['reach-0', 'silver', '30,30']]) {
            const frame = landing.cloneNode(true);
            frame.id = id;
            frame.removeAttribute('data-cue-mask');
            frame.dataset.states = states;
            frame.firstElementChild.setAttribute('fill', fill);
            landing.parentNode.append(frame);
          }
          for (const frame of landing.parentNode.querySelectorAll('[data-hit-balls]')) {
            frame.dataset.glueBall ??= '0,0';
            frame.dataset.pivots ??= '0,0 0,0 0,0 0,0 0,0';
          }
          window.goals = [];
          document.addEventListener('babyz-resume-after-held', event => window.goals.push(event.detail.goal));
          Math.random = () => 0;
        }""", [list(frame) for frame in SITTING_FRAMES])
        page.mouse.move(60, 110)
        page.mouse.down()
        expect(pose).to_have_attribute("href", "#held-reference-0")
        page.mouse.move(160, 150)
        page.mouse.up()
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#landing-1")
        expect(page.locator("#babyz-storage")).to_have_attribute("data-brain3", "0")
        assert int(page.locator("#babyz-storage").get_attribute("data-energy")) >= 11
        # A movable toy 20 pixels square, 10 pixels below the baby's place and so below the horizon: the walk ends at
        # once, within reach of the baby's chest and straight ahead of a baby turned to the player. The draws are those
        # of check_walk, and every draw after them is 0. The page lists the frames it shows and the toy's events.
        x, y = (float(value) for value in pose.get_attribute("transform")[len("translate("):-1].split())
        page.evaluate("""([x, y]) => {
          document.querySelector('.scene').insertAdjacentHTML('beforeend',
            `<svg class="movable-toy" style="position:absolute;width:0;height:0;pointer-events:none">` +
            `<g id="pick-toy" data-toy-kind="ball" data-toy-size="50" data-draw-rect="-10,-10,10,10" ` +
            `transform="translate(${x} ${y})"><circle r="10"/></g></svg>`);
          window.shown = [];
          document.addEventListener('babyz-baby-frame', ({detail: {place, read}}) => {
            if (read === undefined) window.shown.push(place.getAttribute('href').slice(1));
          });
          window.toyEvents = [];
          for (const type of ['babyz-toy-baby-hold', 'babyz-toy-baby-drop']) {
            document.addEventListener(type, event => window.toyEvents.push([type, event.detail.toy]));
          }
          const words = [0, 0, 0, 1804, 80, 200, 40];
          Math.random = () => (words.length ? words.shift() : 0) / 32768;
        }""", [x, y + 10])
        # Action 247 follows the transitions from the landing's state 3 to state 4, and its first frame is read for the
        # alignment only. Its second frame carries cue 2: the frame after it holds ball 119 within 20 pixels of the
        # toy's rectangle, so the update that shows that frame takes the toy.
        for _ in range(4):
            page.clock.run_for(30)
        shown = page.evaluate("window.shown")
        assert shown == ["idle-3-2-0", "idle-2-4-0", "pick-247-1", "pick-247-2"], shown
        events = page.evaluate("window.toyEvents")
        assert events == [["babyz-toy-baby-hold", "pick-toy"]], events
        # The middle of the toy's rectangle lies on ball 119's point of the frame shown, here and a frame later.
        apart = """() => {
          const place = node => /^translate\\((\\S+) (\\S+)\\)$/.exec(node.getAttribute('transform')).slice(1).map(Number);
          const pose = document.getElementById('room-entry-pose');
          const [x, y] = place(pose), [tx, ty] = place(document.getElementById('pick-toy'));
          const [px, py] = document.getElementById(pose.getAttribute('href').slice(1)).dataset.pivots.split(' ')[3]
            .split(',').map(Number);
          return [tx - x - px, ty - y - py];
        }"""
        assert all(abs(value) < 1 for value in page.evaluate(apart)), page.evaluate(apart)
        page.clock.run_for(30)
        expect(pose).to_have_attribute("href", "#pick-247-3")
        assert all(abs(value) < 1 for value in page.evaluate(apart)), page.evaluate(apart)
        # The action's end ends the plan's step. The goal draws its phase for the held toy, lets the toy go and ends,
        # and the goal that follows takes the baby back from state 17.
        for _ in range(3):
            page.clock.run_for(30)
        events = page.evaluate("window.toyEvents")
        assert events == [["babyz-toy-baby-hold", "pick-toy"], ["babyz-toy-baby-drop", "pick-toy"]], events
        goals = page.evaluate("window.goals")
        assert goals[0] == "playWithSprite" and len(goals) > 1, goals
        assert "pick-17-4-0" in page.evaluate("window.shown"), page.evaluate("window.shown")
        assert not errors, errors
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
            return decode_kept_baby_record(page.evaluate("key => localStorage.getItem(key)", key))

        def feed(changes):
            page.evaluate("""changes => document.dispatchEvent(new CustomEvent('babyz-care-fields', {detail: changes}))""",
                          changes)

        def restore(archive, reloads=False, *, filename="backup.zip"):
            with page.expect_file_chooser() as chooser:
                page.get_by_role("button", name="Restore").click()
            mime = "application/zip" if filename.endswith(".zip") else "application/octet-stream"
            file = {"name": filename, "mimeType": mime, "buffer": archive}
            if reloads:
                with page.expect_navigation():
                    chooser.value.set_files(file)
            else:
                chooser.value.set_files(file)

        expect(status).to_have_text(kept_line)
        room, rested = kept()
        assert room == "Nursery"
        initial = read_care_fields(rested)
        # The rested load also wore the medicine off, made the baby well with fullness 50 and took the chicken pox's
        # level to 50 (storage-page.mjs restedIllness).
        assert initial.brains == (100, 50, 50, 3, 0, 0, 50, 7, 12)
        assert initial.saved_time > read_care_fields(save).saved_time + 180 * 60
        # A meal changes fullness and meal time, and the page stamps the save.
        feed({"fullness": 60, "lastMealTime": 1_200_000_000})
        fed = kept()[1]
        fields = read_care_fields(fed)
        assert (fields.brains, fields.last_meal_time) == ((100, 60, 50, 3, 0, 0, 50, 7, 12), 1_200_000_000), fields
        assert fields.saved_time >= initial.saved_time
        assert saved_baby_identity(fed) == saved_baby_identity(save)
        page.locator(".sound-options summary").click()
        sounds = page.locator("#babyz-sounds")
        area = page.locator("#babyz-area-sounds")
        front = page.locator("#babyz-front-sounds")
        expect(area).to_be_checked()
        area.uncheck()
        sounds.uncheck()
        expect(area).to_be_disabled()
        expect(front).to_be_disabled()
        sounds.check()
        expect(area).to_be_enabled()
        expect(area).not_to_be_checked()
        left.press("Space")
        expect(left).to_be_checked()
        page.reload()
        expect(status).to_have_text(kept_line)
        expect(left).to_be_checked()
        assert kept() == ("Nursery", fed)
        expect(area).not_to_be_checked()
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
        page.locator(".sound-options summary").click()
        area.check()
        feed({"fullness": 70})
        left.press("Space")
        expect(left).not_to_be_checked()
        restore(backup, reloads=True)
        expect(status).to_have_text("Restored 1 baby and the rooms. " + kept_line)
        expect(area).not_to_be_checked()
        expect(left).to_be_checked()
        assert kept() == ("Nursery", fed)
        # A second tab opened before a meal must not write its stale copy back over the meal.
        other = context.new_page()
        other.goto(url)
        expect(other.locator("#babyz-storage-status")).to_have_text(kept_line)
        feed({"fullness": 61})
        other.evaluate("""() => document.dispatchEvent(new CustomEvent('babyz-care-fields', {detail: {energy: 90}}))""")
        expect(other.locator("#babyz-storage-status")).to_contain_text("Another tab changed this baby")
        other.close()
        fed = kept()[1]
        assert read_care_fields(fed).brains[:2] == (100, 61)
        # A .baby replaces the care progress of this baby alone. Cancelling leaves the later meal intact.
        with page.expect_download() as pending:
            page.get_by_role("button", name="Download .baby").click()
        copy = pending.value
        assert copy.path().read_bytes() == fed
        feed({"fullness": 72})
        left.press("Space")
        expect(left).not_to_be_checked()
        page.once("dialog", lambda dialog: dialog.dismiss())
        restore(fed, filename=copy.suggested_filename)
        expect(status).to_have_text("Restore cancelled.")
        assert read_care_fields(kept()[1]).brains[1] == 72
        page.once("dialog", lambda dialog: dialog.accept())
        restore(fed, reloads=True, filename=copy.suggested_filename)
        expect(status).to_have_text(f"Restored care progress for {name}. " + kept_line)
        expect(left).not_to_be_checked()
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


# The authored room of the camera check, 64 by 32 room pixels shown at twice their size: a backdrop whose left half is
# navy and right half red, the baby's pose a yellow 6 by 8 at (24, 8), and a toy's green 4 by 4 picture at (29, 10)
# that overlaps it. The photo covers (24, 8)-(33, 16) of the room, its right edge rounded up to 36
# (babyz/photos-and-baby-book.md#the-camera-on-the-house-page).
CAMERA_ROOM = (64, 32)
CAMERA_COLORS = {"left": "#0c2238", "right": "#d22b41", "baby": "#ffcc00", "toy": "#22aa44", "white": "#ffffff"}
CAMERA_PHOTO = (12, 8)
# Points of the photo and what they show with the background: the baby, the backdrop beside the baby and below the
# toy, and the toy over the baby and past it.
CAMERA_POINTS = ((0, 0, "baby"), (6, 0, "left"), (5, 3, "toy"), (8, 3, "toy"), (10, 5, "right"), (7, 7, "left"))
CAMERA_PIXELS = """(canvas, [points, [width, height]]) => {
  // The dialog shows a small photo at its own size in the middle of its place.
  const left = Math.floor((canvas.width - width) / 2), top = Math.floor((canvas.height - height) / 2);
  const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
  return points.map(([x, y]) => Array.from(data.slice(((top + y) * canvas.width + left + x) * 4,
    ((top + y) * canvas.width + left + x) * 4 + 3)));
}"""

# A mirror's frame in that room, 4 by 8 at (32, 8), all glass but its last pixel, with the strip it reflects right
# beside it here, at (28, 8). Points of the photo in its glass and what they show: the baby's two last columns, the toy,
# which is above the baby, the room's image where nothing moves in the strip, and the frame.
MIRROR_FRAME = {"left": 32, "top": 8, "width": 4, "height": 8, "stride": 4,
                "pixels": bytes([253] * 3 + [9] + [253] * 28)}
MIRROR_POINTS = ((11, 0, "baby"), (10, 0, "baby"), (9, 0, "right"), (11, 3, "baby"), (10, 4, "toy"), (9, 3, "toy"),
                 (11, 7, "right"))


def camera_expected(background):
    colors = [CAMERA_COLORS[name if background or name in ("baby", "toy") else "white"]
              for _, _, name in CAMERA_POINTS]
    return [[int(color[i:i + 2], 16) for i in (1, 3, 5)] for color in colors]


def authored_chest(width=1024, height=768, picture=""):
    """A Frog in the house's usual place with a coloured rectangle for each animation group."""
    x, y = width - 393, height - 303
    layers = []
    for name, top, color in (("RestingA", 0, "#4a6"), ("DroppedA", 0, "#6b6"), ("Chomp", 0, "#ac4"),
                             ("Belch", 0, "#db4"), ("Open", -52, "#284"), ("OpenFront", 80, "#6a7")):
        if name == "OpenFront":
            layers.append('<g data-chest-items=""></g>')
        hidden = '' if name == "RestingA" else ' visibility="hidden"'
        layers.append(f'<rect data-chest-frame="{name}" data-index="0" x="0" y="{top}" width="173" '
                      f'height="{180 - top}" fill="{color}"{hidden}/>')
    return (f'<svg id="babyz-chest" viewBox="0 0 {width} {height}" display="none">'
            f'<defs><g id="chest-picture-duo-ball">{picture}</g></defs>'
            f'<g data-chest="Frog" transform="translate({x} {y})" data-rect="{x},{y},{x + 173},{y + 180}" '
            f'data-open-rect="0,-52,173,180" data-toggle="20,0,153,120" data-open-toggle="30,-52,143,78" '
            f'data-slots="{json.dumps(SLOTS)}" data-accept-closed="1" role="button" tabindex="0" '
            f'data-sounds=\'{json.dumps(dict(open=5, close=5, chomp=5, noise=6))}\' '
            f'aria-label="Frog toy chest" aria-expanded="false" pointer-events="visiblePainted">'
            f'{"".join(layers)}</g></svg>{inline_module(CHEST_MODULE)}')


@contextmanager
def authored_house_server(book=False, local_files=False, mirror=False, frames=False, adoption=None):
    """A room of the house page with the bar's camera and the storage panel, served through the production handler
    with the repository's web folder, whose /shared/ modules and JPEG XL codec the photos need. With `book` the page
    keeps a baby and carries the Baby Book's bitmaps as tools/babyz/baby_book.py writes them, here each a gray square.
    With `local_files` it also carries the palette of File Manager, here the grays. With `mirror` the room has
    MIRROR_FRAME."""
    root = Path(__file__).resolve().parents[2]
    art = glass = ""
    if book:
        square = image_source(png_image(2, 2, bytes(4), ["#c0c0c0"]))
        art = ('<div id="babyz-book-art" hidden>' + "".join(
            f'<img data-book-bitmap="{number}" width="2" height="2" src="{square}" alt="">' for number in BOOK_BITMAPS)
            + "</div>")
    if local_files or frames:
        art += photo_palette(["#" + f"{index:02x}" * 3 for index in range(256)])
    width, height = CAMERA_ROOM
    if mirror:
        with mock.patch("tools.babyz.mirror.MIRROR_STRIP", 4):
            glass, script = mirror_view(MIRROR_FRAME, width, height)
        art += script
    backdrop = png_image(width, height, bytes(int(x >= width // 2) for _ in range(height) for x in range(width)),
                         [CAMERA_COLORS["left"], CAMERA_COLORS["right"]])
    toy = png_image(4, 4, bytes(16), [CAMERA_COLORS["toy"]])
    if frames:
        # The authored frame shares the room's toy colour. Its inset takes the 12 by 8 camera shot at native size.
        images = "".join(f'<image data-toy-frame="{group}" data-inset="2,2,20,16" x="0" y="0" width="24" height="20" '
                         f'href="{image_source(toy)}" display="none"/>'
                         for group in ("RestingA", "GrabbedA", "DroppedA", "MountedA"))
        script = (root / "web/babyz/intercom.mjs").read_text(encoding="utf-8")
        art += (f'<template id="babyz-photo-frame"><svg class="movable-toy" viewBox="0 0 {width} {height}">'
                f'<g role="button" data-toy-kind="red-picture-frame" transform="translate(0 0)">{images}</g>'
                f'</svg></template><script type="module">{script}</script>')
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{import_map(ROOM_MODULES)}
<title>Authored house camera fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {2 * width}px; height: {2 * height}px }}
  .scene > img, .scene > svg {{ position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block;
    image-rendering: pixelated; shape-rendering: crispEdges; pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
  .house-controls {{ position: absolute; left: 0; top: {2 * height}px }}
</style>
<section class="house-room" data-room="Nursery"><div class="scene">
  <img class="backdrop" width="{width}" height="{height}" src="{image_source(backdrop)}" alt="Nursery">{glass}
  <svg class="entry-centers" viewBox="0 0 {width} {height}">
    <g display="none"><rect width="{width}" height="{height}" fill="red"/></g>
    <use data-house-baby="" href="#camera-pose" transform="translate(24 8)"/></svg>
  <svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="camera-toy" transform="translate(29 10)">
    <image x="0" y="0" width="4" height="4" href="{image_source(toy)}"/></g></svg>
  <div class="house-controls" id="house-controls" data-size="{width},{height}">
    <button type="button" id="house-camera-button" aria-label="Camera" hidden>Camera</button></div>
</div></section>
<svg width="0" height="0" aria-hidden="true"><defs><g id="camera-pose">
  <rect width="6" height="8" fill="{CAMERA_COLORS["baby"]}"/></g></defs></svg>
{storage_panel("Nursery", authored_kept_save() if book else None,
               initial_fatness=adoption.code.fatness if adoption else None, adoption=adoption)}{art}
</html>
"""
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        write_hosted_nursery(page, route)
        with serve_house(route) as url:
            yield url


@contextmanager
def serve_house(route: Path, *, stock=False):
    """Serve a prepared house with the same web modules, policy and compression as the game."""
    root = Path(__file__).resolve().parents[2]
    with TemporaryDirectory() as temp:
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        bundle = resolve_babyz_bundle_root(route) if stock else None
        base = handler_for(store, runtime_config={}, web_root=root / "web", game_chooser=stock,
                           babyz_bundle_root=bundle,
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        if stock:
            handler = production_handler(base, babyz_house_dir=route)
        else:
            handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def check_adoption_storage(browser, url):
    """Keep a meal in the prepared house and restore the same care in an empty profile."""
    from playwright.sync_api import expect

    archive = None
    for fresh in (False, True):
        context = browser.new_context(accept_downloads=True)
        try:
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url)
            status = page.locator("#babyz-storage")
            expect(status).to_have_attribute("data-fullness", "50")
            expect(page.locator("#babyz-download-baby")).to_have_count(0)
            if fresh:
                with page.expect_navigation():
                    page.locator("#babyz-restore-file").set_input_files(
                        {"name": "backup.zip", "mimeType": "application/zip", "buffer": archive})
            else:
                page.evaluate("""document.dispatchEvent(new CustomEvent('babyz-care-fields',
                    {detail: {fullness: 77, energy: 33}}))""")
                page.reload()
            expect(status).to_have_attribute("data-fullness", "77")
            expect(status).to_have_attribute("data-energy", "33")
            assert not page.evaluate("Object.keys(localStorage).some(key => key.startsWith('babyz:baby:'))")
            if not fresh:
                with page.expect_download() as pending:
                    page.locator("#babyz-back-up").click()
                archive = pending.value.path().read_bytes()
            assert not errors, errors
        finally:
            context.close()


def check_camera(browser, url):
    """Take a photo without and with the background, save it, find it in the Picture Gallery with the room's pixels
    and back it up, with no content security policy error on the way. The bar's press is dispatched as house-travel.mjs
    dispatches it (tests/babyz/house-travel.test.mjs checks the bar)."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 640, "height": 720}, accept_downloads=True)
    try:
        page = context.new_page()
        errors, refused = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: refused.append(message.text)
                if message.type == "error" and "Content Security Policy" in message.text else None)
        page.goto(url)
        expect(page.locator("#house-camera-button")).to_be_visible()
        page.evaluate("""() => {
          window.shutters = 0;
          document.addEventListener('babyz-camera-shutter', () => window.shutters++);
          document.dispatchEvent(new CustomEvent('babyz-house-camera-press'));
        }""")
        dialog = page.locator("#babyz-camera")
        expect(dialog).to_be_visible()
        expect(dialog.get_by_role("status")).to_have_text(
            "Do you want to save this photo?\n  It will take 1K of disk space.")
        preview = dialog.locator("canvas")

        def shown(expected):
            for _ in range(200):
                pixels = preview.evaluate(CAMERA_PIXELS, [[point[:2] for point in CAMERA_POINTS], CAMERA_PHOTO])
                if pixels == expected:
                    return
                time.sleep(0.05)
            raise AssertionError(("the photo differs from the room", pixels, expected))

        # The first photo is of the baby and the toy that joined it, on white.
        shown(camera_expected(False))
        assert page.evaluate("window.shutters") == 1
        dialog.get_by_role("checkbox", name="Include background in photo").check()
        dialog.get_by_role("button", name="Take Another Photo").click()
        shown(camera_expected(True))
        assert page.evaluate("window.shutters") == 2
        dialog.get_by_role("button", name="Save", exact=True).click()
        status = page.locator("#babyz-storage-status")
        expect(status).to_have_text("The photo is kept in the Picture Gallery as babyz0.jxl.")
        expect(dialog).to_be_hidden()
        # The Picture Gallery holds the photo with the room's pixels. The JPEG XL decoder may round red down by one.
        page.get_by_role("button", name="Picture Gallery").click()
        album = page.locator("#babyz-photos")
        album.get_by_role("searchbox").fill("babyz0")
        album.locator('[data-gallery-cell="photo:babyz0.jxl"]').wait_for(state="visible", timeout=10000)
        grid = album.locator("[data-gallery-grid]")
        grid.press("Home")
        grid.press("Space")
        grid.press("Enter")
        width, height = CAMERA_PHOTO
        full = album.locator(f'[data-gallery-big] canvas[width="{width}"][height="{height}"]')
        full.wait_for(state="visible", timeout=10000)
        kept = full.evaluate(CAMERA_PIXELS, [[point[:2] for point in CAMERA_POINTS], CAMERA_PHOTO])
        for got, want in zip(kept, camera_expected(True)):
            assert got == want or got == [want[0] - 1, *want[1:]], (kept, camera_expected(True))
        page.locator("#babyz-photos-close").press("Enter")
        with page.expect_download() as pending:
            page.get_by_role("button", name="Back Up").click()
        with ZipFile(BytesIO(pending.value.path().read_bytes())) as archive:
            photo = archive.read("Babyz/Photos/babyz0.jxl")
        assert photo[:2] == b"\xff\x0a" or photo[:12] == b"\0\0\0\x0cJXL \r\n\x87\n", photo[:12]
        # The bitmap command stays reachable on a phone. The fixture has no game palette.
        page.set_viewport_size({"width": 320, "height": 480})
        page.evaluate("document.dispatchEvent(new CustomEvent('babyz-house-camera-press'))")
        expect(dialog).to_be_visible()
        button = dialog.get_by_role("button", name="Save Bitmap...")
        expect(button).to_be_in_viewport(ratio=1)
        expect(preview).to_be_in_viewport(ratio=1)
        button.click()
        destination = page.get_by_role("dialog", name="Select Photo Destination")
        name = destination.get_by_label("File name")
        expect(name).to_have_value("babyz1.bmp")
        name.fill("Play time")
        with page.expect_download() as pending:
            destination.get_by_role("button", name="Download").click()
        expect(dialog).to_be_hidden()
        assert pending.value.suggested_filename == "Play time.bmp"
        bitmap = pending.value.path().read_bytes()
        assert bitmap[:2] == b"BM" and struct.unpack_from("<iiHH", bitmap, 18) == (width, height, 1, 24)
        stride = (width * 3 + 3) & ~3
        for (x, y, _), rgb in zip(CAMERA_POINTS, camera_expected(True)):
            offset = 54 + (height - 1 - y) * stride + 3 * x
            assert bitmap[offset:offset + 3] == bytes(reversed(rgb))
        assert not refused, refused
        assert not errors, errors
    finally:
        context.close()


def check_camera_frame(browser, url):
    """Place the gallery's actual image in the room, and check the decoded inset again after a reload."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 640, "height": 720})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        expect(page.locator("#house-camera-button")).to_be_visible()
        page.evaluate("document.dispatchEvent(new CustomEvent('babyz-house-camera-press'))")
        page.get_by_role("button", name="Put in new picture frame").click()
        for restored in (False, True):
            if restored:
                page.reload()
            copy = page.locator("#nursery-camera-frame-closet-1")
            expect(copy).to_have_attribute("transform", "translate(20 12)")
            inset = copy.locator("image:not([data-toy-frame])")
            expect(inset).to_have_attribute("href", re.compile("^blob:"), timeout=15000)
            samples = inset.evaluate("""async image => {
                const picture = new Image();
                picture.src = image.getAttribute("href");
                await picture.decode();
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                ctx.drawImage(picture, 0, 0);
                return [[0,0],[2,2],[4,4],[9,7]].map(([x,y]) => [...ctx.getImageData(x,y,1,1).data].slice(0,3));
            }""")
            assert samples[:2] == [[40] * 3, [96] * 3], samples
            for actual, expected in zip(samples[2:], ([255, 204, 0], [34, 170, 68]), strict=True):
                assert all(abs(a - b) <= 1 for a, b in zip(actual, expected, strict=True)), samples
        page.get_by_role("button", name="Picture Gallery").click()
        album = page.locator("#babyz-photos")
        album.locator('[data-gallery-cell="photo:babyz0.jxl"]').wait_for(state="visible", timeout=10000)
        grid = album.locator("[data-gallery-grid]")
        grid.press("Home")
        grid.press("Space")
        grid.press("Delete")
        album.locator("[data-gallery-question]").get_by_role("button", name="Delete", exact=True).click()
        expect(inset).to_have_attribute("display", "none")
        expect(inset).not_to_have_attribute("href", re.compile("^blob:"))
        expect(copy).to_have_attribute("transform", "translate(20 12)")
        assert not errors, errors
    finally:
        context.close()


def check_mirror(browser, url):
    """The mirror's glass shows the baby and the toys of the strip beside it, flipped and only where the frame leaves
    glass, on the page and in a photo. It follows a toy that moves and a copy of one that joins the room
    (babyz/rooms.md#the-mirror-on-the-pages)."""
    from playwright.sync_api import expect

    page = browser.new_page(viewport={"width": 640, "height": 720})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def seen(points):
        # A pixel of the photo lies at (24, 8) further in the room, which the page shows at twice its size.
        shot = b64encode(page.locator(".scene").screenshot()).decode("ascii")
        return page.evaluate("""async ([shot, points]) => {
          const bytes = Uint8Array.from(atob(shot), letter => letter.charCodeAt(0));
          const picture = await createImageBitmap(new Blob([bytes], {type: 'image/png'}));
          const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
          context.drawImage(picture, 0, 0);
          return points.map(([x, y]) =>
            [...context.getImageData(2 * (x + 24) + 1, 2 * (y + 8) + 1, 1, 1).data.slice(0, 3)]);
        }""", [shot, [point[:2] for point in points]])

    def colors(points):
        return [[int(CAMERA_COLORS[name][i:i + 2], 16) for i in (1, 3, 5)] for _, _, name in points]

    def check_reflection(points):
        poll(page, lambda: seen(points) == colors(points), message="The glass does not show the strip")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('babyz-house-camera-press'))")
        dialog = page.locator("#babyz-camera")
        expect(dialog).to_be_visible()
        background = dialog.get_by_role("checkbox", name="Include background in photo")
        if not background.is_checked():
            background.check()
            dialog.get_by_role("button", name="Take Another Photo").click()
        poll(page, lambda: dialog.locator("canvas").evaluate(
            CAMERA_PIXELS, [[point[:2] for point in points], CAMERA_PHOTO]) == colors(points),
            message="The photo does not show the strip in the glass")
        dialog.evaluate("dialog => dialog.close()")

    try:
        page.goto(url)
        loose = (*MIRROR_POINTS, (10, 2, "toy"))
        check_reflection(loose)
        # Like drawParts, put the picture in the baby's drawing, under a hand at (29, 10).
        # The original toy layer stays in place to receive input.
        page.evaluate("""() => {
          const pose = document.querySelector('use[data-house-baby]'), svg = pose.namespaceURI;
          const hand = document.createElementNS(svg, 'rect');
          hand.id = 'camera-hand';
          hand.setAttribute('width', '1');
          hand.setAttribute('height', '1');
          hand.setAttribute('fill', document.querySelector('#camera-pose rect').getAttribute('fill'));
          document.getElementById('camera-pose').after(hand);
          const toy = document.createElementNS(svg, 'use'), front = document.createElementNS(svg, 'use');
          toy.setAttribute('data-baby-toy', '');
          toy.setAttribute('href', '#camera-toy');
          front.setAttribute('data-baby-over-toy', '');
          front.setAttribute('href', '#camera-hand');
          front.setAttribute('transform', 'translate(29 10)');
          pose.after(toy, front);
          document.getElementById('camera-toy').ownerSVGElement.setAttribute('opacity', '0');
        }""")
        check_reflection((*MIRROR_POINTS, (10, 2, "baby"), (9, 2, "toy")))
        # The baby hides the two extra uses on release, keeping them for the next hold.
        page.evaluate("""() => {
          for (const use of document.querySelectorAll('use[data-baby-toy], use[data-baby-over-toy]'))
            use.setAttribute('display', 'none');
          document.getElementById('camera-toy').ownerSVGElement.removeAttribute('opacity');
        }""")
        check_reflection(loose)
        # The toy leaves the strip, and a copy of it joins the room higher up in the strip.
        names = page.evaluate("""() => {
          const toy = document.getElementById('camera-toy'), drawing = toy.ownerSVGElement;
          const copy = drawing.cloneNode(true);
          copy.firstElementChild.id = 'camera-toy-1';
          copy.firstElementChild.setAttribute('transform', 'translate(29 6)');
          drawing.after(copy);
          toy.setAttribute('transform', 'translate(2 2)');
          return new Promise(done => setTimeout(() => done([drawing.id, copy.id])));
        }""")
        assert names[0] and names[1] and names[0] != names[1], names
        moved = ((9, 3, "right"), (10, 4, "baby"), (9, 1, "toy"), (10, 1, "toy"), (11, 1, "baby"))
        poll(page, lambda: seen(moved) == colors(moved), message="The glass does not follow the toys")
        # The pointer finds the toy's copy in the strip, at (30, 9), and not its reflection at (33, 9).
        assert page.evaluate("points => points.map(([x, y]) => document.elementFromPoint(x, y).localName)",
                             [[2 * 30 + 1, 2 * 9 + 1], [2 * 33 + 1, 2 * 9 + 1]]) == ["image", "rect"]
        assert not errors, errors
    finally:
        page.close()


def check_book(browser, url):
    """Put a photo in the Baby Book of the page's baby, write its caption, reload, open the book with Ctrl+Z and find
    the photo's pixels and the caption, then back it up, with no content security policy error on the way
    (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages)."""
    from playwright.sync_api import expect

    name, _ = saved_baby_identity(authored_kept_save())
    context = browser.new_context(viewport={"width": 640, "height": 720}, has_touch=True, accept_downloads=True)
    try:
        page = context.new_page()
        errors, refused = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: refused.append(message.text)
                if message.type == "error" and "Content Security Policy" in message.text else None)
        page.goto(url)
        expect(page.get_by_role("button", name="Baby Book")).to_be_visible()
        page.evaluate("() => document.dispatchEvent(new CustomEvent('babyz-house-camera-press'))")
        camera = page.locator("#babyz-camera")
        expect(camera).to_be_visible()
        camera.get_by_role("button", name="Put in Babybook").click()
        book = page.locator("#babyz-book")
        expect(book).to_be_visible()
        expect(camera).to_be_hidden()
        expect(page.locator("#babyz-storage-status")).to_have_text(
            f"The photo is kept in the Picture Gallery as babyz0.jxl and is the last page of {name}'s Baby Book.")

        def opened(caption):
            expect(book.get_by_text(f"Baby Book for {name}", exact=True)).to_be_visible()
            expect(book.get_by_text("Pg 1/1", exact=True)).to_be_visible()
            expect(book.get_by_role("textbox", name="Caption")).to_have_value(caption)
            # The photo is drawn at its own size in the middle of the page's photo place. The JPEG XL decoder may
            # round red down by one.
            photo = book.get_by_role("img", name="The page's photo")
            for _ in range(200):
                pixels = photo.evaluate(CAMERA_PIXELS, [[point[:2] for point in CAMERA_POINTS], CAMERA_PHOTO])
                if all(got == want or got == [want[0] - 1, *want[1:]]
                       for got, want in zip(pixels, camera_expected(False))):
                    return
                time.sleep(0.05)
            raise AssertionError(("the book's photo differs from the room", pixels, camera_expected(False)))

        opened("FILL THIS IN!")
        book.get_by_role("textbox", name="Caption").fill("First bath")
        page.reload()
        expect(page.get_by_role("button", name="Baby Book")).to_be_visible()
        expect(book).to_be_hidden()
        page.keyboard.press("Control+KeyZ")
        expect(book).to_be_visible()
        opened("First bath")
        # Turn the page on a phone and rotate while the book is open.
        viewport = page.viewport_size
        try:
            page.set_viewport_size({"width": 320, "height": 480})
            expect(book).to_be_in_viewport(ratio=1)
            book.get_by_role("button", name="Previous Page").tap()
            expect(book.get_by_text("Cover Page", exact=True)).to_be_visible()
            page.set_viewport_size({"width": 480, "height": 320})
            expect(book).to_be_in_viewport(ratio=1)
            book.get_by_role("button", name="Next Page").tap()
            expect(book.get_by_role("textbox", name="Caption")).to_have_value("First bath")
            book.get_by_role("button", name="Close").tap()
        finally:
            page.set_viewport_size(viewport)
        expect(book).to_be_hidden()
        with page.expect_download() as pending:
            page.get_by_role("button", name="Back Up").click()
        with ZipFile(BytesIO(pending.value.path().read_bytes())) as archive:
            settings = dict(json.loads(archive.read("Babyz/Settings/storage.json"))["entries"])
        kept = json.loads(settings["babyz:book:" + name])
        assert [(entry["photo"]["key"], entry["photo"]["own"], entry["caption"]) for entry in kept["pages"]] == [
            ("babyz0.jxl", True, "First bath")], kept
        assert not refused, refused
        assert not errors, errors
    finally:
        context.close()


def local_files_bitmap(*pixels):
    """A bottom-up 24-bit Windows bitmap of one row, the pixels given as (red, green, blue)."""
    row = b"".join(bytes((blue, green, red)) for red, green, blue in pixels)
    row += bytes(-len(row) % 4)
    info = struct.pack("<IiiHHIIiiII", 40, len(pixels), 1, 1, 24, 0, len(row), 0, 0, 0, 0)
    return struct.pack("<2sIHHI", b"BM", 54 + len(row), 0, 0, 54) + info + row


def check_local_files(browser, url):
    """Add a bitmap and a Baby Book with its photo through File Manager, find the bitmap in the Picture Gallery and the
    book's page with its photo and caption, then download both and compare their bytes, with no content security
    policy error or page error on the way (babyz/photos-and-baby-book.md#local-files)."""
    from playwright.sync_api import expect

    name, _ = saved_baby_identity(authored_kept_save())
    garden, photo = local_files_bitmap((0, 160, 0)), local_files_bitmap((255, 0, 0), (0, 0, 255))
    book = (f"\xa7{name} - 1.bmp\r\nFirst bath\r\r\nat home\xa4\r\n@@@@@@@@\r\n").encode("cp1252")
    context = browser.new_context(viewport={"width": 1024, "height": 800}, accept_downloads=True)
    try:
        page = context.new_page()
        errors, refused = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: refused.append(message.text)
                if message.type == "error" and "Content Security Policy" in message.text else None)
        page.goto(url)
        opener = page.get_by_role("button", name="File Manager")
        expect(opener).to_be_visible()
        window = page.locator('[data-browser-options="local-files"]')

        def open_window():
            opener.click()
            expect(window.get_by_role("dialog", name="File Manager")).to_be_visible()

        def download(folder, row):
            window.locator(f'[data-local-files-folder="{folder}"]').click()
            window.locator(f'[data-local-files-row="{row}"]').click()
            with page.expect_download() as pending:
                window.get_by_role("button", name="Download").click()
            return pending.value.suggested_filename, pending.value.path().read_bytes()

        open_window()
        window.locator('input[type="file"]').set_input_files([
            {"name": "Garden.bmp", "mimeType": "image/bmp", "buffer": garden},
            {"name": f"{name}.babybook", "mimeType": "application/octet-stream", "buffer": book},
            {"name": f"{name} - 1.bmp", "mimeType": "image/bmp", "buffer": photo}])
        added = window.locator('[data-local-files-results] [data-result="added"]')
        expect(added).to_have_count(2)
        assert window.locator('[data-local-files-results] [data-result="refused"]').count() == 0
        window.get_by_role("dialog", name="File Manager").press("Escape")
        expect(window).to_have_count(0)
        # The bitmap is a photo of the Picture Gallery under its own name.
        page.get_by_role("button", name="Picture Gallery").click()
        album = page.locator("#babyz-photos")
        album.get_by_role("searchbox").fill("Garden")
        album.locator('[data-gallery-cell="photo:garden.bmp"]').wait_for(state="visible", timeout=10000)
        album.get_by_role("button", name="Close window").click()
        expect(album).to_be_hidden()
        # The book opens at its page, with the caption's line break and the photo drawn from the bitmap as it came.
        page.keyboard.press("Control+KeyZ")
        pages = page.locator("#babyz-book")
        expect(pages).to_be_visible()
        expect(pages.get_by_text("Pg 1/1", exact=True)).to_be_visible()
        expect(pages.get_by_role("textbox", name="Caption")).to_have_value("First bath\nat home")
        canvas = pages.get_by_role("img", name="The page's photo")
        expected = [[255, 0, 0], [0, 0, 255]]
        for _ in range(200):
            pixels = canvas.evaluate(CAMERA_PIXELS, [[(0, 0), (1, 0)], (2, 1)])
            if pixels == expected:
                break
            time.sleep(0.05)
        assert pixels == expected, pixels
        pages.get_by_role("button", name="Close").click()
        expect(pages).to_be_hidden()
        # Both go out as they came: the bitmap, and the book's folder with the same file and photo.
        open_window()
        assert download("photos", "Garden.bmp") == ("Garden.bmp", garden)
        archive_name, archive = download("books", name)
        assert archive_name == f"{name} Baby Book.zip", archive_name
        with ZipFile(BytesIO(archive)) as zipped:
            assert zipped.namelist() == [f"Baby Book/{name}/{name}.babybook", f"Baby Book/{name}/{name} - 1.bmp"]
            assert zipped.read(f"Baby Book/{name}/{name}.babybook") == book
            assert zipped.read(f"Baby Book/{name}/{name} - 1.bmp") == photo
        assert not refused, refused
        assert not errors, errors
    finally:
        context.close()


# An authored Playroom of 320 by 240 drawn at twice its size: a closet of one column and two rows shown, holding a ball
# the page carries, a doll and a train, so its limit is 2, with its Down and Up buttons, the room's own ball and a
# hidden train, the model of the closet's trains. The ball's frames put the hold anchor, (128, 90), on the ball's middle,
# and the train's put its anchor, (300, 300), on the train's middle. The ball has a frame in each rolling group and a
# fixed friction and bounce, so a thrown copy stops soon, and the room has one floor, at 220, of material d.
CLOSET_ROOM = (320, 240)


@contextmanager
def authored_closet_server():
    """A room closet and a movable ball served through the production handler (babyz/rooms.md#the-closets)."""
    root = Path(__file__).resolve().parents[2]
    width, height = CLOSET_ROOM
    backdrop = png_image(width, height, bytes(width * height), ["#e0e0e0"])
    ball = image_source(png_image(36, 36, bytes(36 * 36), ["#d02020"]))
    hide = ' display="none"'
    frames = "".join(f'<image data-toy-frame="{group}" x="110" y="72" width="36" height="36" href="{ball}"'
                     f'{"" if group == "RestingA" else hide}/>'
                     for group in ("RestingA", "GrabbedA", "DroppedA", *(f"Used{letter}" for letter in "ABCDEFGH")))
    train = image_source(png_image(36, 36, bytes(36 * 36), ["#20a020"]))
    train_frames = "".join(f'<image data-toy-frame="{group}" x="282" y="282" width="36" height="36" href="{train}"'
                           f'{"" if group == "RestingA" else hide}/>'
                           for group in ("RestingA", "GrabbedA", "DroppedA"))
    shapes = {name: image_source(png_image(40, 40, bytes(1600), [color]))
              for name, color in (("ball", "#d02020"), ("doll", "#2020d0"), ("train", "#20a020"))}
    doll_slot = ' data-takes="panda-bear"'
    entries = (("ball", 0, 0, ' data-takes="star-ball"'), ("doll", 1, 1, doll_slot),
               ("doll", 0, 1, doll_slot),
               ("train", 1, 2, ' data-takes="train"'))
    items = "".join(f'<image data-closet-item="{name}" data-slot="{slot}" data-entry="{entry}"{takes} x="200" '
                    f'y="{20 + 40 * slot}" width="40" height="40" href="{shapes[name]}"'
                    f'{"" if slot == entry else hide}/>' for name, slot, entry, takes in entries)
    buttons = "".join(f'<g data-closet-button="{name}" data-hit="250,{top},270,{top + 20}">'
                      f'<rect data-button-state="1" x="250" y="{top}" width="20" height="20" fill="#ffff00" '
                      f'display="none"/><rect data-button-state="2" x="250" y="{top}" width="20" height="20" '
                      f'fill="#808000" display="none"/></g>' for name, top in (("up", 20), ("down", 60)))
    # A two-colour doll with a grip on ball 6. It moves above the body while held.
    ball_fields = {"diameter": 22, "shown": True, "fill": 1, "outline": -1, "outlineColor": -1,
                   "fuzz": 0, "texture": None}
    balls = [{**ball_fields, "shown": index == 0} for index in range(6)]
    balls.append({**ball_fields, "diameter": 10, "fill": 2})

    def pose(y):
        return b64encode(bytes(6 * 9) + struct.pack("<3h3b", 0, y, 0, 0, 0, 0)).decode("ascii")

    model = {"balls": balls, "scales": {"points": 256, "balls": 256}, "attached": [],
             "frames": {0: pose(0), 1: pose(-16)}, "lines": [], "paintBalls": [], "textures": [],
             "drawLinesBeforeBalls": False, "drawSmallBalls": False}
    actions = {i: [1 if i in (6, 7, 21, 24) else 0] for i in range(3, 25)}
    dolls = {"models": {"Panda Bear": model}, "palette": ["#000000", "#2222ee", "#ffffff"], "actions": actions}
    doll = movable_toy_element(width, height, "Panda Bear", "panda-bear", "", "Playroom",
                               ' data-doll="Panda Bear" data-toy-size="75"', 100, 120, [], hidden=True)
    intercom = (root / "web/babyz/intercom.mjs").read_text(encoding="utf-8")
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{import_map(ROOM_MODULES)}
<title>Authored closet fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {2 * width}px; height: {2 * height}px }}
  .scene > img, .scene > svg {{ position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block }}
  .scene .movable-toy {{ pointer-events: none }}
  .movable-toy image, .movable-toy [data-toy-frame] rect {{ pointer-events: all }}
</style>
<div class="scene">
  <img class="backdrop" width="{width}" height="{height}" src="{image_source(backdrop)}" alt="Playroom"
    data-floor-cell="{width}" data-room-floors="220" data-room-materials="d">
  <svg class="closet-contents" id="playroom-closet" data-room-closet="" viewBox="0 0 {width} {height}"
    data-slots="200,20,240,60;200,60,240,100" data-columns="1" data-limit="2" data-keeps="star-ball,train,panda-bear"
    data-drop="200,20,240,100">{items}{buttons}</svg>
  <svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="playroom-star-ball" data-toy-kind="star-ball"
    data-room="Playroom" tabindex="0" role="button" aria-label="Rubber Star Ball" aria-pressed="false"
    data-friction="33" data-elasticity="92" transform="translate(-90 30)">{frames}</g></svg>
  <svg class="movable-toy" display="none" viewBox="0 0 {width} {height}"><g id="playroom-train" data-toy-kind="train"
    data-room="Playroom" tabindex="0" role="button" aria-label="Train" aria-pressed="false"
    transform="translate(0 0)">{train_frames}</g></svg>
  {doll}
</div>
<script type="application/json" id="movable-dolls">{json.dumps(dolls)}</script>
{inline_module(DOLL_MODULE)}
<script type="module">{intercom}</script>
{module_script(CLOSET_MODULE)}
</html>
"""
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        write_hosted_nursery(page, route)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        base = handler_for(store, runtime_config={}, web_root=root / "web",
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def check_closets(browser, url):
    """Scroll the authored closet with its buttons, take its ball into the hand and put it back, put the room's own
    ball back and throw a copy of it out, which rolls and rests on a rolling frame, then reload, which keeps both, and
    put the copy back. Then take out a train, which the room does not own, from its hidden model, throw it, reload,
    which keeps it, and put it back. Take the doll, follow its grip through the pose change, drop it and put it
    back after a reload. Each release over the closet pauses first, so the hand has moved less than 30
    since the previous update."""
    from playwright.sync_api import expect

    context = browser.new_context(viewport={"width": 2 * CLOSET_ROOM[0], "height": 2 * CLOSET_ROOM[1]})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        shown = """() => Array.from(document.querySelectorAll('#playroom-closet [data-closet-item]'))
          .filter(node => !node.hasAttribute('display')).map(node => node.dataset.closetItem + node.dataset.slot)"""
        # The display of a toy's drawing: None while shown, "none" while hidden and "gone" without the toy.
        hidden = """id => {
          const toy = document.getElementById(id);
          return toy ? toy.ownerSVGElement.getAttribute('display') : 'gone';
        }"""

        def gently(x, y):
            page.mouse.move(2 * x, 2 * y - 2)
            time.sleep(0.1)
            page.mouse.move(2 * x, 2 * y)
            time.sleep(0.1)
            page.mouse.up()

        assert page.evaluate(shown) == ["ball0", "doll1"]
        # Down moves the closet a row, and Up moves it back.
        page.mouse.click(2 * 260, 2 * 70)
        assert page.evaluate(shown) == ["doll0", "train1"]
        page.mouse.click(2 * 260, 2 * 30)
        assert page.evaluate(shown) == ["ball0", "doll1"]
        # The ball's slot puts a copy of the room's ball in the hand. Released over the closet, it goes back in.
        page.mouse.move(2 * 220, 2 * 40)
        page.mouse.down()
        copy = page.locator("#playroom-star-ball-closet-1")
        expect(copy).to_have_attribute("aria-pressed", "true")
        assert page.evaluate(shown) == ["doll1"]
        gently(220, 50)
        expect(copy).to_have_count(0)
        # The room's own ball goes back in too, and stays as the model of the next copy.
        page.mouse.move(2 * 38, 2 * 120)
        page.mouse.down()
        expect(page.locator("#playroom-star-ball")).to_have_attribute("aria-pressed", "true")
        gently(225, 80)
        assert page.evaluate(hidden, "playroom-star-ball") == "none"
        # Polled with page.evaluate: wait_for_function compiles its condition in the page, which the page's script
        # policy refuses.
        def until(condition, seconds=15):
            deadline = time.monotonic() + seconds
            while not condition():
                assert time.monotonic() < deadline, "timed out"
                page.wait_for_timeout(20)

        until(lambda: len(page.evaluate(shown)) == 2)
        page.mouse.move(2 * 220, 2 * 40)
        page.mouse.down()
        expect(copy).to_have_attribute("aria-pressed", "true")
        page.mouse.move(2 * 100, 2 * 150)
        page.mouse.up()
        assert page.evaluate(hidden, "playroom-star-ball-closet-1") is None
        # The thrown copy rolls through its rolling groups and rests on a rolling frame
        # (babyz/toys.md#the-roll-of-the-balls): its place and frame stop changing for half a second.
        frame = "id => document.querySelector(`#${id} image:not([display])`).dataset.toyFrame"
        until(lambda: page.evaluate(frame, "playroom-star-ball-closet-1").startswith("Used"))
        state = """id => {
          const toy = document.getElementById(id);
          return toy.getAttribute('transform') + ' ' + toy.querySelector('image:not([display])').dataset.toyFrame;
        }"""
        seen, since = None, time.monotonic()

        def resting():
            nonlocal seen, since
            now = page.evaluate(state, "playroom-star-ball-closet-1")
            if now != seen:
                seen, since = now, time.monotonic()
            return time.monotonic() - since > 0.5

        until(resting)
        assert page.evaluate(frame, "playroom-star-ball-closet-1").startswith("Used")
        # A reload shows the closet from its first position. The room's own ball stays in the closet, and the copy
        # comes back where it rests, on its resting frame: the room's record keeps no frame.
        page.reload()
        assert page.evaluate(shown) == ["ball0", "doll1"]
        assert page.evaluate(hidden, "playroom-star-ball") == "none"
        assert page.evaluate(hidden, "playroom-star-ball-closet-1") is None
        assert page.evaluate(frame, "playroom-star-ball-closet-1") == "RestingA"

        def press(id):
            box = page.locator(f"#{id} image:not([display])").bounding_box()
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.down()

        # Released gently over the closet, the copy goes back in.
        press("playroom-star-ball-closet-1")
        expect(copy).to_have_attribute("aria-pressed", "true")
        gently(225, 80)
        expect(copy).to_have_count(0)
        # The train's slot, a row down, puts a copy of the hidden train in the hand, held by its middle. Thrown away
        # from the closet it stays out, also after a reload, while the model stays hidden.
        page.mouse.click(2 * 260, 2 * 70)
        assert page.evaluate(shown) == ["doll0", "train1"]
        page.mouse.move(2 * 220, 2 * 80)
        page.mouse.down()
        train = page.locator("#playroom-train-closet-1")
        expect(train).to_have_attribute("aria-pressed", "true")
        page.mouse.move(2 * 40, 2 * 200)
        page.mouse.up()
        assert page.evaluate(hidden, "playroom-train-closet-1") is None
        assert page.evaluate(hidden, "playroom-train") == "none"
        page.reload()
        assert page.evaluate(hidden, "playroom-train-closet-1") is None
        assert page.evaluate(hidden, "playroom-train") == "none"
        # Pressed where it rests and released gently over the closet, it goes back in and stays gone after a reload.
        press("playroom-train-closet-1")
        expect(train).to_have_attribute("aria-pressed", "true")
        gently(225, 80)
        expect(train).to_have_count(0)
        page.reload()
        expect(train).to_have_count(0)
        assert page.evaluate(hidden, "playroom-train") == "none"
        # The doll's own live drawing replaces its shelf picture. Its moving grip follows the
        # pointer in the doubled room, and a release restores the shorter resting pose.
        assert page.evaluate(shown) == ["ball0", "doll1"]
        page.mouse.move(440, 160)
        page.mouse.down()
        doll = page.locator("#playroom-panda-bear-closet-1")
        expect(doll).to_have_attribute("aria-pressed", "true")
        page.mouse.move(180, 286)
        grip = """toy => {
          const frame = toy.querySelector('[data-toy-frame="Doll"]');
          const [x, y] = frame.dataset.hold.split(",").map(Number);
          const point = new DOMPoint(x, y).matrixTransform(toy.getScreenCTM());
          return [Math.round(point.x), Math.round(point.y), frame.querySelectorAll("path").length >= 2];
        }"""
        until(lambda: doll.evaluate(grip) == [180, 286, True])
        held = doll.locator("[data-toy-frame]").get_attribute("height")
        gently(90, 150)
        expect(doll).to_have_attribute("aria-pressed", "false")
        until(lambda: int(doll.locator("[data-toy-frame]").get_attribute("height")) < int(held))
        page.reload()
        expect(doll.locator('[data-toy-frame="Doll"] rect')).to_be_visible()
        assert page.evaluate(hidden, "playroom-panda-bear") == "none"
        doll.locator("[data-toy-frame] rect").hover()
        page.mouse.down()
        expect(doll).to_have_attribute("aria-pressed", "true")
        gently(225, 80)
        expect(doll).to_have_count(0)
        page.reload()
        expect(doll).to_have_count(0)
        assert not errors, errors
    finally:
        context.close()


@contextmanager
def served_page(page):
    """A page prepared as tools/babyz/hosted_nursery.py prepares it, with its gzip and brotli, served through the
    production handler on a loopback port."""
    with TemporaryDirectory() as temp:
        route = Path(temp) / "babyz"
        write_hosted_nursery(page, route)
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=route)
        base = handler_for(store, runtime_config={}, web_root=route,
                           crash_report_config=CrashReportConfig(enabled=False, directory=Path(temp) / "reports"))
        handler = production_handler(base, babyz_nursery=load_babyz_nursery(route), compression=babyz_compression(route))
        with GameServer(("127.0.0.1", 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{server.server_port}/babyz/"
            finally:
                server.shutdown()
                thread.join()


def poll(page, condition, seconds=15, message="timed out"):
    """Wait until condition() holds, polling with page.evaluate: wait_for_function compiles its condition in the page,
    which the page's script policy refuses."""
    deadline = time.monotonic() + seconds
    while not condition():
        assert time.monotonic() < deadline, message
        page.wait_for_timeout(20)


def authored_tone(frequency, samples=4000, rate=8000):
    """An 8-bit mono PCM WAV file of a sine tone, the form in which the preparers decode a recording. clip_sources keeps
    it as FLAC where PETZ_FLAC_TOOLS names the flac program (babyz/README.md#sounds-of-the-prepared-pages)."""
    data = bytes(128 + round(100 * math.sin(2 * math.pi * frequency * i / rate)) for i in range(samples))
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate, 1, 8)
    body = b"WAVEfmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(data)) + data
    return b"RIFF" + struct.pack("<I", len(body)) + body


# The page logs every recording it starts, by its address, before the browser plays it.
PLAY_LOG = """
window.plays = [];
const startPlaying = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
  window.plays.push(this.src);
  return startPlaying.call(this);
};"""


def toy_frames(groups, x, y, size, source):
    """A toy's frames, one image of each group at (x, y), the first shown."""
    hide = ' display="none"'
    return [f'<image data-toy-frame="{group}" x="{x}" y="{y}" width="{size}" height="{size}" href="{source}"'
            f'{"" if index == 0 else hide}/>' for index, group in enumerate(groups)]


# An authored Back Yard of 320 by 240 with one floor, at 200, of material 1, which is sandy ground
# (babyz/toys.md#the-ground-under-a-toy). The Beach Ball and the Rubber Duo Ball rest on it. Their 24-pixel frames put
# the hold anchor, (128, 90), on the ball's middle. The Beach Ball has only the rolling groups its update shows
# (babyz/toys.md#the-beach-ball) and its gravity of 30. The Duo Ball has a fixed friction and bounce, so it stops soon.
YARD = (320, 240)
YARD_BALLS = {"back-yard-beach-ball": "beach-ball", "back-yard-duo-ball": "duo-ball"}


@contextmanager
def authored_yard_server():
    root = Path(__file__).resolve().parents[2]
    width, height = YARD
    backdrop = png_image(width, height, bytes(width * height), ["#7cae4a"])
    beach = image_source(png_image(24, 24, bytes(576), ["#f0c020"]))
    duo = image_source(png_image(24, 24, bytes(576), ["#2050d0"]))
    still_groups = ("RestingA", "GrabbedA", "DroppedA")
    balls = [movable_toy_element(width, height, "Beach Ball", "beach-ball", "", "Back Yard", ' data-gravity="30"',
                                 -60, 98, toy_frames((*still_groups, "UsedG", "UsedH"), 116, 78, 24, beach)),
             movable_toy_element(width, height, "Rubber Duo Ball", "duo-ball", "", "Back Yard",
                                 ' data-friction="33" data-elasticity="92"', 40, 98,
                                 toy_frames((*still_groups, *(f"Used{letter}" for letter in "ABCDEFGH")), 116, 78, 24,
                                            duo))]
    intercom = (root / "web/babyz/intercom.mjs").read_text(encoding="utf-8")
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored Back Yard fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {width}px; height: {height}px }}
  .scene > img, .scene > svg {{ position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block }}
  .scene > img, .scene .movable-toy {{ pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
</style>
<div class="scene" data-room="Back Yard">
  <img class="backdrop" width="{width}" height="{height}" src="{image_source(backdrop)}" alt="Back Yard"
    data-floor-cell="{width}" data-room-floors="200" data-room-materials="1">
  {"".join(balls)}
</div>
<script type="module">{intercom}</script>
</html>
"""
    with served_page(page) as url:
        yield url


def toy_centre(page, toy_id):
    """The middle of the frame that a toy shows. The page finds the frame and measures it in one step, because a toy
    that was just set down can change its frame between the two."""
    return page.locator(f"#{toy_id}").evaluate("""toy => {
      const box = toy.querySelector('image:not([display])').getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    }""")


def throw_toy(page, toy_id, move):
    """Press a toy, move the hand, then move it by `move` again and let go while moving. The release must fall in the
    30-millisecond tick of the last move, so that the hand's two samples differ by `move` (intercom.mjs sampleHand):
    the move and the release go out just after a tick has begun."""
    x, y = toy_centre(page, toy_id)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 60)
    page.wait_for_timeout(90)
    page.evaluate("() => new Promise(resolve => setTimeout(resolve, 31 - performance.now() % 30))")
    page.mouse.move(x + move[0], y - 60 + move[1])
    page.mouse.up()


def still(page, toy_id, seconds=15):
    """Wait until the toy's place and frame have not changed for half a second."""
    state = """id => {
      const toy = document.getElementById(id);
      return toy.getAttribute('transform') + ' ' + toy.querySelector('[data-toy-frame]:not([display])').dataset.toyFrame;
    }"""
    seen, since = None, time.monotonic()

    def resting():
        nonlocal seen, since
        now = page.evaluate(state, toy_id)
        if now != seen:
            seen, since = now, time.monotonic()
        return time.monotonic() - since > 0.5

    poll(page, resting, seconds, f"{toy_id} did not come to rest")


def translation(page, toy_id):
    text = page.locator(f"#{toy_id}").get_attribute("transform")
    return [int(float(value)) for value in text[len("translate("):-1].split()]


def authored_travel_page():
    """Three rooms, the Nursery mobile, one ball and the same travelling chest as a seven-room house."""
    root = Path(__file__).resolve().parents[2] / "web/babyz"
    width, height = 800, 600
    groups = ("RestingA", "GrabbedA", "DroppedA", *(f"Used{letter}" for letter in "ABCDEFGH"))
    source = image_source(png_image(24, 24, bytes(576), ["#2050d0"]))
    picture = f'<image x="0" y="0" width="20" height="20" href="{source}"/>'
    ball = movable_toy_element(width, height, "Rubber Duo Ball", "duo-ball", "", "Back Yard",
                               ' data-friction="33" data-elasticity="92"', 40, 98,
                               toy_frames(groups, 116, 78, 24, source))

    mobile = """<button type="button" id="spin-mobile">Spin the mobile</button>
<span data-mobile-frame="normal">Rest</span>
<span data-mobile-frame="spin" hidden>First</span>
<span data-mobile-frame="spin" hidden>Second</span>
<span data-mobile-frame="spin" hidden>Third</span>
<span data-mobile-frame="spin" hidden>Fourth</span>"""

    def room(name, contents=""):
        return f"""<section class="house-room" data-room="{name}"><div class="scene" data-room="{name}">
<div class="backdrop" data-floor-cell="{width}" data-room-floors="470" data-room-materials="1"></div>
<svg class="entry-centers" viewBox="0 0 {width} {height}"><use data-house-baby=""/></svg>
{contents}</div></section>"""

    return f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Authored house travel</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {width}px; height: {height}px }}
  .scene > svg {{ position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
</style>
{import_map((HOUSE_MODULE,))}
{room("Back Yard", ball)}{room("Playroom")}{room("Nursery", mobile)}
<div id="house-controls" data-size="{width},{height}" data-first-room="Back Yard">
  <div class="house-bar"><button id="house-nav-button" data-rect="0,0,50,30">Go</button></div>
  <div id="house-nav" hidden>
    <button data-room="Playroom" data-rect="0,30,90,60">Playroom</button>
    <button data-room="Nursery" data-rect="90,30,180,60">Nursery</button>
  </div>
</div>
<output id="house-room"></output>
{authored_chest(width, height, picture)}
{inline_module(HOUSE_MODULE)}
{inline_module(root / "mobile.mjs")}
{inline_module(root / "intercom.mjs")}
{inline_module(root / "draw-order.mjs")}
</html>"""


def check_mobile_travel(browser, url):
    """The mobile keeps its place in the two spins while the player visits the Playroom."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 830, "height": 650})
    try:
        page = context.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))

        def travel(room):
            page.locator("#house-nav-button").press("Enter")
            page.locator(f'#house-nav [data-room="{room}"]').press("Enter")
            page.clock.run_for(60)  # The house takes two updates to change rooms.
            expect(page.locator("#house-room")).to_have_text(room)

        travel("Nursery")
        frame = page.locator("[data-mobile-frame]:not([hidden])")
        expect(frame).to_have_text("Rest")
        page.evaluate("""() => {
          window.spinSounds = 0;
          document.addEventListener('babyz-mobile-spin', () => window.spinSounds++);
        }""")
        page.get_by_role("button", name="Spin the mobile").press("Space")
        expect(frame).to_have_text("First")
        # Leave between frame changes. The first two updates still run in the Nursery.
        page.clock.run_for(10)
        travel("Playroom")
        expect(frame).to_be_hidden()
        expect(frame).to_have_text("Third")
        page.clock.run_for(600)  # Longer than both spins combined.
        expect(frame).to_have_text("Third")
        travel("Nursery")
        expect(frame).to_be_visible()
        expect(frame).to_have_text("Third")
        for step in ("Fourth", "First", "Second", "Third", "Fourth", "Rest"):
            page.clock.run_for(30)
            expect(frame).to_have_text(step)
        assert page.evaluate("window.spinSounds") == 1
        assert not errors, errors
    finally:
        context.close()


def check_chest(browser, url):
    """Stow a ball, open the chest in another room, reload, take it out and reload again."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 830, "height": 650})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        ball = "back-yard-duo-ball"
        toy = page.locator(f"#{ball}")
        page.mouse.move(*toy_centre(page, ball))
        page.mouse.down()
        expect(toy).to_have_attribute("aria-pressed", "true")
        page.mouse.move(487, 357)
        page.wait_for_timeout(100)
        page.mouse.up()
        expect(toy).to_have_attribute("data-chest-slot", re.compile("[0-5]"))
        expect(page.locator('[data-chest-frame="RestingA"]')).to_have_attribute("visibility", "visible")
        page.locator("#house-nav-button").press("Enter")
        page.locator('#house-nav [data-room="Playroom"]').press("Enter")
        expect(page.locator("#house-room")).to_have_text("Playroom")
        page.mouse.click(467, 322)
        slot = page.locator("#babyz-chest [data-slot]")
        expect(slot).to_be_visible()
        page.reload()
        expect(page.locator("#house-room")).to_have_text("Playroom")
        expect(slot).to_be_visible()
        box = slot.bounding_box()
        assert box["width"] == 20
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + 8)
        page.mouse.down()
        expect(toy).to_have_attribute("aria-pressed", "true")
        page.mouse.move(200, 440)
        page.wait_for_timeout(100)
        page.mouse.up()
        expect(slot).to_have_count(0)
        still(page, ball)
        where = toy_centre(page, ball)
        page.reload()
        expect(toy).to_be_visible()
        expect(page.locator(f'.scene[data-room="Playroom"] #{ball}')).to_have_count(1)
        expect(slot).to_have_count(0)
        assert toy_centre(page, ball) == where
        assert not errors, errors
    finally:
        context.close()


def check_yard_balls(browser, url):
    """Throw the Back Yard's Beach Ball and Rubber Duo Ball: each flies, shows its rolling frames, lands on the sandy
    ground with its contact, rests and keeps its place in babyz:Back Yard:toy:<id>, which a reload restores."""
    context = browser.new_context(viewport={"width": 360, "height": 280})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("""() => {
          window.yard = [];
          for (const type of ['babyz-surface-sandy', 'babyz-surface-wet', 'babyz-beach-ball-drop', 'babyz-duo-ball-drop',
                              'babyz-beach-ball-contact', 'babyz-duo-ball-contact']) {
            document.addEventListener(type, event => window.yard.push([type, event.target.id]), true);
          }
          window.shownFrames = [];
          new MutationObserver(records => {
            for (const {target} of records) {
              if (target.dataset?.toyFrame && !target.hasAttribute('display')) {
                window.shownFrames.push([target.closest('[data-toy-kind]').id, target.dataset.toyFrame]);
              }
            }
          }).observe(document.querySelector('.scene'), {subtree: true, attributes: true, attributeFilter: ['display']});
        }""")
        records = {}
        for toy_id, kind, move in (("back-yard-beach-ball", "beach-ball", (24, -24)),
                                   ("back-yard-duo-ball", "duo-ball", (-24, -24))):
            # A release outside the move's tick is a slow drop, with its drop event: the toy then falls, rests and is
            # thrown again.
            for _ in range(3):
                seen = len(page.evaluate("window.yard"))
                throw_toy(page, toy_id, move)
                still(page, toy_id)
                events = page.evaluate("window.yard")[seen:]
                if ["babyz-" + kind + "-drop", toy_id] not in events:
                    break
            else:
                raise AssertionError(f"{toy_id}: no release fell in the tick of the last move")
            # Thrown above the floor, the ball flies and lands on the sandy ground, which plays its contact first.
            assert ["babyz-surface-sandy", toy_id] in events, events
            assert ["babyz-" + kind + "-contact", toy_id] in events, events
            assert not [event for event in events if event[0] == "babyz-surface-wet"], events
            shown = [frame for toy, frame in page.evaluate("window.shownFrames") if toy == toy_id]
            assert any(frame.startswith("Used") for frame in shown), shown
            if kind == "beach-ball":
                assert {frame for frame in shown if frame.startswith("Used")} <= {"UsedG", "UsedH"}, shown
            # At rest the room keeps the ball's resting rectangle.
            x, y = translation(page, toy_id)
            record = page.evaluate("key => JSON.parse(localStorage.getItem(key))", "babyz:Back Yard:toy:" + toy_id)
            assert record["rect"] == [x + 116, y + 78, x + 140, y + 102], (record, x, y)
            records[toy_id] = record["rect"]
        # A reload shows each ball on its resting frame where it rests.
        page.reload()
        for toy_id, rect in records.items():
            assert translation(page, toy_id) == [rect[0] - 116, rect[1] - 78], (toy_id, rect)
            frame = page.locator(f"#{toy_id} [data-toy-frame]:not([display])").get_attribute("data-toy-frame")
            assert frame == "RestingA", (toy_id, frame)
        assert not errors, errors
    finally:
        context.close()


# An authored Kitchen of 320 by 160, its floor at 100 of material 0: the refrigerator of authored_kitchen_server with its
# jar in slot 2, and a food closet at (20, 5)-(80, 60) whose first slot gives a Sponge, a copy of a hidden model, whose
# second a jar like the refrigerator's, whose third a Rag and whose fourth a Cookie Jar, each a copy of a hidden model
# (babyz/kitchen.md#the-prepared-kitchen). The Sponge's and the Rag's frames put their hold anchor, (300, 300), on their
# middle. The Sponge's pickup and slow drop play its own recording and its contact another. The Cookie Jar hangs from
# (300, 300) too: its shut frames are 24 by 40 and its FloorLidOpen frame, the raised lid, 20 rows taller. The hidden
# cookie's frames put its anchor, (315, 308), on their middle. The baby stands still at (290, 120), its draw rectangle
# (273, 103)-(307, 137), for the Rag to scrub: no playback module moves it (babyz/toys.md#the-rag).
FOOD_CLOSET_ROOM = (320, 160)


@contextmanager
def authored_food_closet_server():
    root = Path(__file__).resolve().parents[2]
    width, height = FOOD_CLOSET_ROOM
    places = [[1, 113, -75], [1, 128, -75], [1, 141, -75], [2, 113, -42], [2, 128, -42], [2, 141, -42]]
    sponge = image_source(png_image(24, 24, bytes(576), ["#e8d040"]))
    shapes = {name: image_source(png_image(20, 20, bytes(400), [color]))
              for name, color in (("sponge", "#e8d040"), ("jar", "#f0c000"), ("rag", "#a0a0e0"),
                                  ("cookie-jar", "#c08040"))}
    items = (f'<image data-closet-item="Sponge" data-slot="0" data-entry="0" data-takes="sponge" x="30" y="10" '
             f'width="20" height="20" href="{shapes["sponge"]}"/>'
             f'<image data-closet-item="Banana Food Jar" data-slot="1" data-entry="1" data-takes="banana-food-jar" '
             f'x="55" y="10" width="20" height="20" href="{shapes["jar"]}"/>'
             f'<image data-closet-item="Rag" data-slot="2" data-entry="2" data-takes="rag" x="30" y="35" '
             f'width="20" height="20" href="{shapes["rag"]}"/>'
             f'<image data-closet-item="Cookie Jar" data-slot="3" data-entry="3" data-takes="cookie-jar" x="55" y="35" '
             f'width="20" height="20" href="{shapes["cookie-jar"]}"/>')
    still_groups = ("RestingA", "GrabbedA", "DroppedA")
    model = movable_toy_element(width, height, "Sponge", "sponge", "", "Kitchen", "", 0, 0,
                                toy_frames(still_groups, 288, 288, 24, sponge), hidden=True)
    rag = movable_toy_element(width, height, "Rag", "rag", "", "Kitchen", "", 0, 0,
                              toy_frames((*still_groups, "Scrubbing"), 288, 288, 24,
                                         image_source(png_image(24, 24, bytes(576), ["#a0a0e0"]))), hidden=True)
    shut, lid = (image_source(png_image(24, rows, bytes(24 * rows), ["#c08040"])) for rows in (40, 60))
    hide = ' display="none"'
    jar_frames = [f'<image data-toy-frame="{group}" x="288" y="280" width="24" height="40" href="{shut}"'
                  f'{"" if group == "RestingA" else hide}/>' for group in still_groups]
    jar_frames.append(f'<image data-toy-frame="FloorLidOpen" x="288" y="260" width="24" height="60" href="{lid}"{hide}/>')
    cookie_jar = movable_toy_element(width, height, "Cookie Jar", "cookie-jar", "", "Kitchen", "", 0, 0, jar_frames,
                                     hidden=True)
    cookie = movable_toy_element(width, height, "Cookie", "cookie", "", "Kitchen", ' data-edible="100" data-flavor="-1"',
                                 0, 0, toy_frames(still_groups, 309, 302, 12,
                                                  image_source(png_image(12, 12, bytes(144), ["#b07030"]))),
                                 hidden=True)
    sounds = dict(zip(("sponge", "contact"), clip_sources([authored_tone(660), authored_tone(220)])))
    toy_sounds = {"sponge": {"clips": [sounds["sponge"]], "own": [0]},
                  "plastic": {"clips": [sounds["contact"]], "contact": [0]}}
    modules = "".join(inline_module(root / "web/babyz" / name)
                      for name in ("intercom.mjs", "kitchen-fridge.mjs"))
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{import_map((CLOSET_MODULE, root / "web/babyz/crib-toys.mjs"))}
<title>Authored food closet fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ position: relative; width: {width}px; height: {height}px; touch-action: none }}
  .scene > svg {{ position: absolute; inset: 0; display: block; width: 100%; height: 100% }}
  .scene .movable-toy, .scene .fridge-contents, .scene .closet-contents {{ pointer-events: none }}
  .movable-toy image {{ pointer-events: all }}
</style>
<div class="scene" data-room="Kitchen">
  <svg viewBox="0 0 {width} {height}" aria-label="Kitchen"><rect width="{width}" height="{height}" fill="beige"
      data-floor-cell="{width}" data-room-floors="100" data-room-materials="0"/>
    <rect data-closet-shown="shut" x="20" y="5" width="60" height="55" fill="peru"/>
    <rect data-closet-shown="open" display="none" x="20" y="5" width="60" height="55" fill="wheat"/>
    <g data-fridge-shown="shut"><rect x="190" y="5" width="70" height="70" fill="tan"/></g>
    <g data-fridge-shown="open" display="none"><rect x="190" y="5" width="70" height="70" fill="white"/></g>
    <defs>{kitchen_frame("entry-reference-0", "teal")}</defs>
    <use id="room-entry-pose" href="#entry-reference-0" transform="translate(290 120)"/></svg>
  <svg class="closet-contents" id="kitchen-closet" viewBox="0 0 {width} {height}" data-open="false"
       data-opening="20,5,80,60" data-closing="20,5,26,60"
       data-slots="30,10,50,30;55,10,75,30;30,35,50,55;55,35,75,55" data-columns="2" data-limit="1"
       data-keeps="sponge,banana-food-jar,rag,cookie-jar" data-drop="20,5,80,60">
    <g data-closet-shown="open" display="none">{items}</g></svg>
  <svg class="fridge-contents" id="kitchen-fridge" viewBox="0 0 {width} {height}" data-open="false"
       data-container="190,5,260,75" data-opening="208,5,260,75" data-closing="190,5,200,75;250,5,260,75"
       data-slots="210,10,224,35;225,10,239,35;240,10,250,35;210,40,224,70;225,40,239,70;240,40,250,70">
    <g data-fridge-shown="open" display="none">
      <g data-stored="banana-food-jar" data-slot="2" data-food="banana-food-jar"
         data-places="{json.dumps(places, separators=(",", ":"))}" transform="translate(141 -75)">
        <rect data-away-frame="1" x="100" y="100" width="8" height="10" fill="gold"/>
        <rect data-away-frame="2" display="none" x="100" y="100" width="8" height="12" fill="gold"/></g></g></svg>
  <svg class="movable-toy" viewBox="0 0 {width} {height}"><g id="banana-food-jar" role="img" aria-label="Banana Food Jar"
       data-hold-magic="300,300" data-flavor="0" data-food-kind="banana-food-jar" display="none" transform="translate(0 0)">
    <rect x="290" y="290" width="16" height="16" fill="none" pointer-events="all"/>
    <rect data-food-frame="grabbed" display="none" x="290" y="285" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="dropped" display="none" x="290" y="288" width="16" height="16" fill="khaki"/>
    <rect data-food-frame="resting" display="none" x="290" y="290" width="16" height="16" fill="gold"/></g></svg>
  {model}
  {rag}
  {cookie_jar}
  {cookie}
</div>
<script type="application/json" id="kitchen-toy-audio">{json.dumps(toy_sounds)}</script>
<script>{play_foley("Kitchen")}
{{
  const toyScene = document.querySelector('.scene[data-room="Kitchen"]');
  const toySounds = JSON.parse(document.getElementById("kitchen-toy-audio").textContent);
  toyScene.addEventListener("babyz-sponge-pickup", () => playFoley(toySounds.sponge, "own"));
  toyScene.addEventListener("babyz-sponge-drop", () => playFoley(toySounds.sponge, "own"));
  toyScene.addEventListener("babyz-sponge-contact", () => playFoley(toySounds.plastic, "contact"));
}}</script>
{modules}
{inline_module(root / "web/babyz/kitchen-closet.mjs")}
</html>
"""
    with served_page(page) as url:
        yield url


def open_food_closet(page):
    from playwright.sync_api import expect
    page.mouse.click(50, 45)
    expect(page.locator("#kitchen-closet")).to_have_attribute("data-open", "true")


def gently(page, x, y):
    """Move the hand to (x, y) and let go there once a 30-millisecond tick has passed: a release under 30 pixels."""
    page.mouse.move(x, y - 2)
    page.wait_for_timeout(100)
    page.mouse.move(x, y)
    page.wait_for_timeout(100)
    page.mouse.up()


def check_sponge(browser, url):
    """Take the Sponge from the open food closet, set it down on the floor, where the room keeps its place, then put it
    back with a gentle release over the closet. Its pickup and drop each start its recording, which the server
    answers."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 200})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(PLAY_LOG)
        page.goto(url)
        page.evaluate("""() => {
          window.sponge = [];
          for (const type of ['babyz-sponge-pickup', 'babyz-sponge-drop']) {
            document.addEventListener(type, event => window.sponge.push([type, event.target.id]), true);
          }
        }""")
        recording = page.evaluate("""() => new URL(JSON.parse(document.getElementById('kitchen-toy-audio').textContent)
          .sponge.clips[0], location.href).href""")
        open_food_closet(page)
        # The Sponge's slot puts a copy of the hidden model in the hand.
        page.mouse.move(40, 20)
        page.mouse.down()
        copy = page.locator("#kitchen-sponge-closet-1")
        expect(copy).to_have_attribute("aria-pressed", "true")
        assert page.locator("#kitchen-sponge").evaluate("toy => toy.ownerSVGElement.getAttribute('display')") == "none"
        # Set down on the floor, it stays there, and the room keeps it with its resting rectangle.
        gently(page, 120, 92)
        expect(copy).to_have_attribute("aria-pressed", "false")
        assert translation(page, "kitchen-sponge-closet-1") == [-180, -208]
        key = "babyz:Kitchen:toy:kitchen-sponge-closet-1"
        record = page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)
        assert record["rect"] == [108, 80, 132, 104], record
        assert page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:toys'))") == {
            "away": [], "copies": ["kitchen-sponge-closet-1"]}
        # Released gently over the open closet, it goes back in: the copy, its record and its place in the room go.
        x, y = toy_centre(page, "kitchen-sponge-closet-1")
        page.mouse.move(x, y)
        page.mouse.down()
        expect(copy).to_have_attribute("aria-pressed", "true")
        gently(page, 50, 40)
        expect(copy).to_have_count(0)
        assert page.evaluate("key => localStorage.getItem(key)", key) is None
        assert page.evaluate("() => localStorage.getItem('babyz:Kitchen:toys')") is None
        events = page.evaluate("window.sponge")
        sponge = "kitchen-sponge-closet-1"
        assert events == [["babyz-sponge-pickup", sponge], ["babyz-sponge-drop", sponge]] * 2, events
        # Each pickup and slow drop starts the Sponge's own recording, which the server answers as its media type.
        assert page.evaluate("window.plays") == [recording] * 4, page.evaluate("window.plays")
        response = page.request.get(recording)
        assert response.ok, response.status
        assert response.headers["content-type"] == ("audio/flac" if recording.endswith(".flac") else "audio/wav")
        assert not errors, errors
    finally:
        context.close()


def check_foods_reload(browser, url):
    """Take a jar from the food closet and let it fall: it bounces on the floor, slides to rest, and the Kitchen keeps
    it, with the refrigerator's own jar in its slot, under babyz:Kitchen:foods. A reload shows it at the same place on
    its resting frame (babyz/kitchen.md#the-fall-of-the-kitchens-toys)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 200})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Word 0 gives every food the friction 28 and the bounce 15.
        page.add_init_script("""Math.random = () => 0;
          window.contacts = 0;
          document.addEventListener('babyz-fridge-food-contact', () => window.contacts++);""")
        page.goto(url)
        open_food_closet(page)
        # The jar's slot puts a new jar in the hand at its hold magic, (300, 300).
        page.mouse.move(65, 20)
        page.mouse.down()
        jar = page.locator("#banana-food-jar-closet-1")
        expect(jar).to_have_attribute("data-held", "true")
        # Released gently above the floor at 100, it meets it on the third update at translate(-180 -197), bounces once
        # and slides to rest ten pixels further down, with a contact for the bounce and one for the landing.
        gently(page, 120, 60)
        expect(jar).not_to_have_attribute("data-held", "true")
        expect(jar).to_have_attribute("transform", "translate(-180 -187)")
        assert page.evaluate("window.contacts") == 2, page.evaluate("window.contacts")
        resting = page.locator('#banana-food-jar-closet-1 [data-food-frame="resting"]')
        expect(resting).not_to_have_attribute("display", "none")
        kept = page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:foods'))")
        assert kept == [{"id": "banana-food-jar", "slot": 2},
                        {"id": "banana-food-jar-closet-1", "rect": [110, 103, 126, 119]}], kept
        page.reload()
        expect(jar).to_have_attribute("transform", "translate(-180 -187)")
        expect(jar).not_to_have_attribute("display", "none")
        expect(resting).not_to_have_attribute("display", "none")
        expect(page.locator('#kitchen-fridge [data-food="banana-food-jar"]')).to_have_attribute("data-slot", "2")
        assert page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:foods'))") == kept
        assert not errors, errors
    finally:
        context.close()


def kitchen_toys(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('babyz:Kitchen:toys'))")


def check_rag(browser, url):
    """Take the Rag from the open food closet and hold it over the baby, which it scrubs, set it down on the floor, where
    the room keeps it with the size it drew, then put it back with a gentle release over the closet
    (babyz/toys.md#the-rag)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 200})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("""() => {
          window.rag = [];
          for (const type of ['babyz-rag-pickup', 'babyz-rag-scrub', 'babyz-rag-drop']) {
            document.addEventListener(type, event => window.rag.push([type, event.target.id]), true);
          }
        }""")
        rag_id = "kitchen-rag-closet-1"
        rag = page.locator("#" + rag_id)
        open_food_closet(page)
        # The Rag's slot puts a copy of the hidden model in the hand.
        page.mouse.move(40, 45)
        page.mouse.down()
        expect(rag).to_have_attribute("aria-pressed", "true")
        # Held at (290, 120), its drawn rectangle, (278, 108)-(302, 132), overlaps the baby's less 5 pixels on each
        # side, so its update scrubs the baby and shows its Scrubbing frame.
        page.mouse.move(290, 120)
        poll(page, lambda: ["babyz-rag-scrub", rag_id] in page.evaluate("window.rag"), message="the Rag scrubbed nothing")
        expect(rag.locator('[data-toy-frame="Scrubbing"]')).not_to_have_attribute("display", "none")
        # Set down on the floor away from the baby, it stays there, and the room keeps it with its place and size.
        gently(page, 150, 92)
        expect(rag).to_have_attribute("aria-pressed", "false")
        still(page, rag_id)
        x, y = translation(page, rag_id)
        key = "babyz:Kitchen:toy:" + rag_id
        record = page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)
        assert record["rect"] == [x + 288, y + 288, x + 312, y + 312], (record, x, y)
        assert 10 <= record["size"] <= 20 and str(record["size"]) == rag.get_attribute("data-toy-size"), record
        assert kitchen_toys(page) == {"away": [], "copies": [rag_id]}
        # Released gently over the open closet, it goes back in: the copy, its record and its place in the room go.
        page.mouse.move(*toy_centre(page, rag_id))
        page.mouse.down()
        expect(rag).to_have_attribute("aria-pressed", "true")
        gently(page, 50, 40)
        expect(rag).to_have_count(0)
        assert page.evaluate("key => localStorage.getItem(key)", key) is None
        assert kitchen_toys(page) is None
        kinds = [kind for kind, _ in page.evaluate("window.rag")]
        assert [kind for kind in kinds if kind != "babyz-rag-scrub"] == ["babyz-rag-pickup", "babyz-rag-drop"] * 2, kinds
        # Away from the baby the Rag scrubs nothing.
        assert "babyz-rag-scrub" not in kinds[kinds.index("babyz-rag-drop"):], kinds
        assert not errors, errors
    finally:
        context.close()


def check_cookie_jar(browser, url):
    """Take the Cookie Jar from the open food closet and set it down. A press on the upper half of the shut jar opens
    its lid, a press below the lid's third gives the hand a cookie, which a gentle release there puts back, and a press
    on the lid's third shuts it. Shut, the jar gives no cookie (babyz/toys.md#the-treat-boxes-on-the-pages)."""
    from playwright.sync_api import expect
    context = browser.new_context(viewport={"width": 360, "height": 200})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("""() => {
          window.jar = [];
          for (const type of ['babyz-cookie-jar-pickup', 'babyz-cookie-jar-drop', 'babyz-cookie-pickup',
                              'babyz-cookie-drop', 'babyz-treat-drop']) {
            document.addEventListener(type, event => window.jar.push([type, event.target.id]), true);
          }
        }""")
        jar_id, cookie_id = "kitchen-cookie-jar-closet-1", "kitchen-cookie-closet-1"
        jar, cookie = page.locator("#" + jar_id), page.locator("#" + cookie_id)
        shut, lid = jar.locator('[data-toy-frame="RestingA"]'), jar.locator('[data-toy-frame="FloorLidOpen"]')
        open_food_closet(page)
        # The Cookie Jar's slot puts a copy of the hidden model in the hand.
        page.mouse.move(65, 45)
        page.mouse.down()
        expect(jar).to_have_attribute("aria-pressed", "true")
        # Set down above the floor, it falls and rests on its resting frame with the lid shut.
        gently(page, 130, 70)
        expect(jar).to_have_attribute("aria-pressed", "false")
        still(page, jar_id)
        expect(shut).not_to_have_attribute("display", "none")
        rest = shut.bounding_box()
        x = rest["x"] + rest["width"] / 2
        # A press on the upper half of the shut jar opens the lid without giving a cookie.
        page.mouse.click(x, rest["y"] + rest["height"] / 4)
        expect(lid).not_to_have_attribute("display", "none")
        expect(shut).to_have_attribute("display", "none")
        expect(cookie).to_have_count(0)
        # Open, the jar's rectangle is its raised lid's. The band below its top third, 3/10 of its height, gives the
        # hand a cookie, which hangs with its middle at the hand, and the lid stays open.
        raised = lid.bounding_box()
        band = raised["y"] + raised["height"] / 3 + 5
        page.mouse.move(x, band)
        page.mouse.down()
        expect(cookie).to_have_attribute("aria-pressed", "true")
        expect(lid).not_to_have_attribute("display", "none")
        assert kitchen_toys(page) == {"away": [], "copies": [jar_id, cookie_id]}
        # Released gently where the hand took it, with its draw point in the band, the cookie goes back into the jar.
        gently(page, x, band)
        expect(cookie).to_have_count(0)
        assert kitchen_toys(page) == {"away": [], "copies": [jar_id]}
        assert page.evaluate("key => localStorage.getItem(key)", "babyz:Kitchen:toy:" + cookie_id) is None
        # A press on the lid's third shuts it.
        page.mouse.click(x, raised["y"] + 5)
        expect(shut).not_to_have_attribute("display", "none")
        expect(lid).to_have_attribute("display", "none")
        # Shut, the jar has no band: the press that took a cookie from the open jar lies in its upper half and opens
        # the lid again, with no cookie.
        page.mouse.click(x, band)
        expect(lid).not_to_have_attribute("display", "none")
        expect(cookie).to_have_count(0)
        events = page.evaluate("window.jar")
        assert events == [["babyz-cookie-jar-pickup", jar_id], ["babyz-cookie-jar-drop", jar_id],
                          ["babyz-cookie-pickup", cookie_id], ["babyz-cookie-jar-drop", jar_id],
                          ["babyz-treat-drop", cookie_id], ["babyz-cookie-drop", cookie_id]], events
        assert not errors, errors
    finally:
        context.close()


# The baby's voice on an authored pose view as tools/babyz/pose_preview.py writes it
# (babyz/autonomous-play.md#the-babys-voice): the entry ends in state 24, the reach and the idle goal's groups keep the
# baby on the floor, action 2 plays the sitting group, and the entry's follow-up 73 plays action 66, which puts action
# 23 on the baby's layer. Each vocal action has one script of two frames that says its own slot, named by the action,
# after its first frame. The giggles 24 and 26 say one recording, the reactions to a sound, 111 and the curious sound
# 22, another, and the other actions a third. The two syllables of the spoken reply each have their own recording.
VOICE_GROUPS = {"entry-reference-": (1, "24,24"), "held-reference-": (1, None), "landing-": (2, "6,3"),
                "planner-": (2, "3,24"), "reach-24-3-": (1, "24,3"), "reach-3-30-": (1, "3,30"), "reach-": (3, "30,30"),
                "reach-30-3-": (1, "30,3"), "idle-3-2-": (1, "3,2"), "idle-2-": (1, "2,2"), "idle-2-3-": (1, "2,3"),
                "idle-3-4-": (1, "3,4"), "idle-4-": (1, "4,4"), "idle-4-3-": (1, "4,3"), "idle-2-4-": (1, "2,4"),
                "idle-4-2-": (1, "4,2"), "idle-sit-": (1, "24,24")}
VOICE_SCRIPTS = {66: [[["playLayeredVocalAction3", 23, 1, 0]], [["playLayeredVocalAction3", 24, 1, 0]]],
                 73: [[["lookAtUser0"], ["playAction2", 2, ["rand2", 0, 2]], ["playVocalAction2", 66, 1],
                       ["playAction2", 2, 1]]]}
GIGGLES, REACTIONS = ("24", "26"), ("111", "22")


@contextmanager
def authored_voice_server():
    root = Path(__file__).resolve().parents[2]
    frames = "".join(kitchen_frame(prefix + str(index), "teal", states=None if index else states)
                     for prefix, (count, states) in VOICE_GROUPS.items() for index in range(count))
    # The house's word picker and dictionary format, with an authored pronunciation for "milk bottle".
    words = converted(build_dictionary([b'eWordConceptIndex_positiveFeedback "" good ""\n'
                                        b'eWordConceptIndex_ball ba "" ball ""\n'
                                        b'eWordConceptIndex_milkBottle "bee ba" "" "milk bottle" ""']))
    reply = (PHONEME_ACTIONS[1][0], PHONEME_ACTIONS[0][1])
    layered = "".join(f'<g id="layered-{action}" data-frames="2" data-voice=""><g data-layer-frame="1" '
                      f'data-sound="{action}" data-script="0"></g></g>' for action in (*VOCAL_ACTIONS, *reply))
    scripts = {"actions": {**IDLE_SCRIPTS["actions"], **VOICE_SCRIPTS}, "frames": IDLE_SCRIPTS["frames"],
               "followUp": 73}
    clips = clip_sources([authored_tone(hz) for hz in (880, 330, 550, 660, 440)])
    script = {"clips": clips, **{str(action): [0 if str(action) in GIGGLES else 1 if str(action) in REACTIONS else 2]
                                 for action in VOCAL_ACTIONS},
              **{str(action): [slot] for slot, action in enumerate(reply, 3)}}
    playback = (import_map((SPEECH_MODULE, VOICE_MODULE)) + inline_module(root / "web/babyz/entry-playback.mjs")
                + module_script(VOICE_MODULE))
    page = f"""<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Authored baby voice fixture</title>
<style>
  body {{ margin: 0 }}
  .scene {{ width: 320px }}
  .scene svg {{ display: block; width: 320px; height: 320px }}
</style>
<div class="scene">
  <svg viewBox="0 0 320 320" aria-label="Nursery"><rect width="320" height="320" fill="beige"/>
    <defs>{frames}</defs>
    <use id="room-entry-pose" href="#entry-reference-0" transform="translate(160 150)" data-floor-cell="320"
         data-room-floors="250"/></svg>
</div>
{VOICE_LINE}
<script type="application/json" id="babyz-voice-words">{json.dumps(words)}</script>
<p id="babyz-storage" data-development="0,7,0,0" hidden></p>
<output id="baby-touch"></output>
<svg width="0" height="0" aria-hidden="true"><defs>{layered}
  <g id="baby-voice" data-babble="{",".join(map(str, BABBLE_ACTIONS))}" data-phonemes="{json.dumps(PHONEME_ACTIONS)}"></g>
  <g id="baby-scripts" data-scripts="{escape(json.dumps(scripts))}"></g></defs></svg>
<svg id="baby-pose" width="0" height="0"><g data-frame="0"></g></svg>
<label>Frame <input id="pose-frame" type="range" min="0" max="0" value="0"></label>
<output id="pose-number">0</output>
<button id="pose-play">Play entry</button>
<script type="application/json" id="held-audio" data-diaper-status="0">{json.dumps({"script": script})}</script>
<script>{play_foley("Nursery")}
const heldSounds = JSON.parse(document.getElementById("held-audio").textContent);</script>
{BABY_VOICE_LISTENER}
{playback}
</html>
"""
    with served_page(page) as url:
        yield url


def check_baby_voice(browser, url):
    """The baby's voice while it plays on the floor: the entry's follow-up and the babble say their sounds as
    babyz-baby-voice. A loud sound without a word makes the baby say one reaction, and a word of praise, concept 3, a
    giggle, each with its recording. Selecting a phrase without a microphone plays the baby's two-syllable reply."""
    context = browser.new_context(viewport={"width": 400, "height": 400})
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Start with draw 0 for Babble after the follow-up and the order of the reactions' choices.
        page.add_init_script(PLAY_LOG + """
window.voices = [];
document.addEventListener('babyz-baby-voice', event => window.voices.push(event.detail), true);
Math.random = () => 0;""")
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(minutes=1))

        def voices():
            return page.evaluate("window.voices")

        def updates(count, until=None):
            for _ in range(count):
                page.clock.run_for(30)
                if until and until():
                    return True
            return False

        # The baby talks on its own. That no recording starts before a user activation is not checked here: the
        # check's own clock and scripts count as an activation in the browser it drives (test_nursery_inventory.py holds the
        # listener's condition).
        assert updates(100, lambda: len(voices()) > 0), "the baby said nothing"
        clips = page.evaluate("""() => JSON.parse(document.getElementById('held-audio').textContent).script.clips
          .map(clip => new URL(clip, location.href).href)""")
        page.mouse.click(380, 20)
        assert page.evaluate("navigator.userActivation.hasBeenActive")

        def send(kind, detail):
            page.evaluate("([kind, detail]) => document.dispatchEvent(new CustomEvent(kind, {detail}))", [kind, detail])

        def said():
            # Babble asks for its sound in the goals' part of an update, before the voice handles a sound, and that
            # vocalization waits until the end of the update, so a reaction asked for in that update is kept out. With
            # every draw 0 Babble asks at a fixed period, which a fixed spacing of tries can meet every time. A sound
            # is heard one update after it was asked for, and Babble's talk wait of 28 keeps it from asking in the next
            # few updates, so a sound or a word sent right after a heard sound finds no vocalization waiting.
            count = len(voices())
            assert updates(40, lambda: len(voices()) > count), f"the baby stopped talking: {voices()}"

        # A loud sound for one update gives one event 42, and the baby asks for one reaction, which it says two updates
        # later. Nothing else in the next 40 updates is a reaction.
        said()
        heard = len(voices())
        send("babyz-voice-sound", {"loud": True})
        updates(1)
        send("babyz-voice-sound", {"loud": False})
        updates(40)
        reactions = [voice for voice in voices()[heard:] if voice in REACTIONS]
        assert len(reactions) == 1, voices()
        assert page.evaluate("window.plays").count(clips[1]) == 1, page.evaluate("window.plays")
        # Praise, heard when it arrives, makes the baby ask for a giggle while it may look around.
        said()
        heard = len(voices())
        send("babyz-voice-word", {"word": 0, "text": "good", "concept": 3, "name": "good"})
        assert updates(20, lambda: any(voice in GIGGLES for voice in voices()[heard:])), f"no giggle: {voices()}"
        updates(2)
        assert clips[0] in page.evaluate("window.plays"), page.evaluate("window.plays")
        # Praise is word 0, so the second repeatable phrase still has its full dictionary index of 2.
        picker = page.get_by_role("combobox", name="Word to say")
        assert picker.locator("option").all_text_contents() == ["ball", "milk bottle"]
        assert picker.select_option(label="milk bottle") == ["2"]
        assert page.locator("#babyz-voice").is_hidden()
        said()
        heard, played = len(voices()), len(page.evaluate("window.plays"))
        # Draw 180 gives 45 after the shift, selecting tone 0 and keeping both syllables at speech stage 7.
        page.evaluate("""() => {
          Math.random = () => 180 / 32768;
          document.addEventListener("babyz-voice-word", event => window.phrase = event.detail, {once: true});
        }""")
        page.get_by_role("button", name="Say", exact=True).click()
        assert page.evaluate("window.phrase") == {"word": 2, "text": "milk bottle", "concept": 108, "name": "milkBottle"}
        assert updates(40, lambda: len(voices()) >= heard + 2), voices()
        assert voices()[heard:] == ["124", "75"], voices()
        assert page.evaluate("window.plays")[played:] == clips[3:5], page.evaluate("window.plays")
        assert not errors, errors
    finally:
        context.close()


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--mobile-only", action="store_true", help="Check mobile playback across baby pickup, release and travel")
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
    group.add_argument("--camera-only", action="store_true",
                       help="Take a photo of an authored room without and with the background, save it, find it in "
                            "the Picture Gallery and back it up")
    group.add_argument("--mirror-only", action="store_true",
                       help="See the baby and the toys in the glass of an authored room's mirror and in a photo of it")
    group.add_argument("--closets-only", action="store_true",
                       help="Scroll an authored closet, take a toy out, put toys back and reload")
    group.add_argument("--book-only", action="store_true",
                       help="Put a photo in the Baby Book, write its caption, reload, open the book with Ctrl+Z and "
                            "back it up")
    group.add_argument("--local-files-only", action="store_true",
                       help="Add a bitmap and a Baby Book through File Manager, find them, download both and compare")
    group.add_argument("--goals-only", action="store_true",
                       help="Run the goal manager on the floor: the drawn goal's action from the script queue and the "
                            "goal a second landing draws")
    group.add_argument("--idle-goal-only", action="store_true",
                       help="Run the idle goal's metascripts on the floor until its plan ends and the next goal starts")
    group.add_argument("--crawl-only", action="store_true",
                       help="Let the idle goal's crawl move the baby a few updates, then lift it mid-crawl")
    group.add_argument("--yard-balls-only", action="store_true",
                       help="Throw the Back Yard's Beach Ball and Duo Ball onto sandy ground, then reload")
    group.add_argument("--sponge-only", action="store_true",
                       help="Take the Sponge from the Kitchen's food closet, set it down and put it back")
    group.add_argument("--baby-voice-only", action="store_true",
                       help="Hear babbling, a reaction to a loud sound, a giggle at praise and a reply to a chosen phrase")
    group.add_argument("--foods-reload-only", action="store_true",
                       help="Let a food from the Kitchen's food closet fall and find it on the floor after a reload")
    group.add_argument("--changing-table-only", action="store_true",
                       help="Lay the baby on the changing table, take its dirty diaper off and lift it off the table")
    group.add_argument("--diaper-changing-only", action="store_true",
                       help="Take the dirty diaper off the baby on the changing table and throw it in the diaper genie, "
                            "open and shut the genie, and let the baby cry to get off the table")
    group.add_argument("--rag-only", action="store_true",
                       help="Take the Rag from the Kitchen's food closet, scrub the baby, set it down and put it back")
    group.add_argument("--cracker-box-only", action="store_true",
                       help="Take a cracker from the Cracker Box, set it down and put it back in the box")
    group.add_argument("--cookie-jar-only", action="store_true",
                       help="Set the Cookie Jar down, open its lid, take a cookie out and put it back, and shut the lid")
    group.add_argument("--treat-only", action="store_true",
                       help="Seat the baby in the high chair and feed it a cracker from the hand")
    group.add_argument("--spoon-only", action="store_true",
                       help="Seat the baby in the high chair, dip the Spoon in a jar and feed it a spoonful")
    group.add_argument("--live-baby-only", action="store_true",
                       help="Make the group of a live frame, draw it when the baby shows it and move its eyelids")
    group.add_argument("--turn-back-only", action="store_true",
                       help="Turn a baby crawling out at the bottom edge back into the room and keep it there")
    group.add_argument("--walk-only", action="store_true",
                       help="Walk the baby to a toy on the floor, spin it back to the player and pick a toy up")
    args = parser.parse_args()
    with authored_nursery_server() as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--disable-gpu"])
        try:
            full = not (args.mobile_only or args.landing_only or args.picture_only or args.save_only or args.storage_only
                        or args.kitchen_only or args.camera_only or args.closets_only or args.book_only
                        or args.goals_only or args.idle_goal_only or args.crawl_only or args.local_files_only
                        or args.yard_balls_only
                        or args.sponge_only or args.baby_voice_only or args.foods_reload_only
                        or args.changing_table_only or args.diaper_changing_only or args.rag_only
                        or args.cracker_box_only or args.cookie_jar_only or args.treat_only or args.live_baby_only
                        or args.turn_back_only or args.walk_only or args.spoon_only or args.mirror_only)
            if full or args.storage_only:
                check_storage(browser, url)
                adoption = new_baby(saved_baby_identity(authored_kept_save())[0], "9-jdbc-daem-dgd")
                with authored_house_server(adoption=adoption) as house:
                    check_adoption_storage(browser, house)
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
            if full or args.goals_only:
                check_goal_manager(browser, url)
            if full or args.idle_goal_only:
                check_idle_goal(browser, url)
            if full or args.crawl_only:
                check_crawl(browser, url)
            if full or args.picture_only:
                check_picture(browser, url)
            if full:
                for touch in (False, True):
                    check_input(browser, url, touch)
            if full or args.kitchen_only or args.cracker_box_only or args.treat_only:
                with authored_kitchen_server() as kitchen:
                    if full or args.kitchen_only:
                        check_kitchen(browser, kitchen)
                        check_fridge(browser, kitchen)
                    if full or args.cracker_box_only:
                        check_cracker_box(browser, kitchen)
                    if full or args.treat_only:
                        check_treat(browser, kitchen)
            if full or args.spoon_only:
                with authored_kitchen_server(spoon=True) as kitchen:
                    check_spoon(browser, kitchen)
            if full or args.changing_table_only:
                with authored_table_server() as table:
                    check_changing_table(browser, table)
            if full or args.diaper_changing_only:
                with authored_diaper_server() as diapers:
                    check_diaper_changing(browser, diapers)
            if full or args.camera_only:
                with authored_house_server() as house:
                    check_camera(browser, house)
                with authored_house_server(frames=True) as house:
                    check_camera_frame(browser, house)
            if full or args.mirror_only:
                with authored_house_server(mirror=True) as house:
                    check_mirror(browser, house)
            if full or args.closets_only:
                with authored_closet_server() as closets:
                    check_closets(browser, closets)
            if full or args.book_only:
                with authored_house_server(book=True) as house:
                    check_book(browser, house)
            if full or args.local_files_only:
                with authored_house_server(book=True, local_files=True) as house:
                    check_local_files(browser, house)
            if full or args.yard_balls_only:
                with authored_yard_server() as yard:
                    check_yard_balls(browser, yard)
            if full or args.yard_balls_only or args.mobile_only:
                with served_page(authored_travel_page()) as travel:
                    if full or args.yard_balls_only:
                        check_chest(browser, travel)
                    if full or args.mobile_only:
                        check_mobile_travel(browser, travel)
            if full or args.sponge_only or args.foods_reload_only or args.rag_only or args.cookie_jar_only:
                with authored_food_closet_server() as kitchen:
                    if full or args.sponge_only:
                        check_sponge(browser, kitchen)
                    if full or args.foods_reload_only:
                        check_foods_reload(browser, kitchen)
                    if full or args.rag_only:
                        check_rag(browser, kitchen)
                    if full or args.cookie_jar_only:
                        check_cookie_jar(browser, kitchen)
            if full or args.baby_voice_only:
                with authored_voice_server() as voice:
                    check_baby_voice(browser, voice)
            if full or args.live_baby_only:
                changing = {**LIVE_BABY, "thinFat": [[0, -4, 6]]}
                live = (f'<script type="application/json" id="baby-live">{json.dumps(changing, separators=(",", ":"))}'
                        f'</script>{module_script(LIVE_MODULE)}')
                with authored_nursery_server(live) as served:
                    check_live_baby(browser, served)
                live = (f'<script type="application/json" id="baby-live">{json.dumps(EYED_BABY, separators=(",", ":"))}'
                        f'</script>{LID_COLORS}{module_script(LIVE_MODULE)}')
                with authored_nursery_server(live) as served:
                    check_eyelids(browser, served)
            if full or args.turn_back_only:
                live = (f'<script type="application/json" id="baby-live">{json.dumps(TURN_BABY, separators=(",", ":"))}'
                        f'</script>{module_script(LIVE_MODULE)}')
                with authored_nursery_server(live) as served:
                    check_turn_back(browser, served)
            if full or args.walk_only:
                live = (f'<script type="application/json" id="baby-live">{json.dumps(WALK_BABY, separators=(",", ":"))}'
                        f'</script>{module_script(LIVE_MODULE)}')
                with authored_nursery_server(live, play_time=PLAY_START) as served:
                    check_walk(browser, served)
                live = (f'<script type="application/json" id="baby-live">{json.dumps(PICK_BABY, separators=(",", ":"))}'
                        f'</script>{module_script(LIVE_MODULE)}')
                with authored_nursery_server(live, play_time=PLAY_START) as served:
                    check_pick_up(browser, served)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
