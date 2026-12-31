"""Check care, Baby Books, imported saves, backups and record playback in the rebuilt house."""

import argparse
import re
from datetime import datetime, timedelta, timezone
from io import BytesIO
from pathlib import Path
import struct
from urllib.parse import urljoin
from zipfile import ZipFile

from server.petz.textures import indexed_bitmap
from tests.babyz.baby_fixture import TWIN_CODE, baby_name, house_save
from tests.babyz.check_playmates import apply_guests, check_playmates, open_menu, start_babyz, wait_house_ready
from tests.babyz.check_stains import check_stains
from tests.babyz.test_room_inventory import saved
from tests.shared import browser_launch_guard  # noqa: F401 (also guard direct script launches)
from tools.babyz.adoption import parse_adoption_code
from tools.babyz.care_fields import read_care_fields
from tools.babyz.clothing import saved_clothes
from tools.babyz.nursery_browser import matching_saved_appearance, saved_baby_identity, saved_body_and_portraits
from tools.babyz.save_layout import save_layout
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, expect, sync_playwright


def visit(page, room):
    page.locator("#house-nav-button").press("Enter")
    page.locator(f'#house-nav button[data-room="{room}"]').press("Enter")
    expect(page.locator("#house-room")).to_have_text(room)
    expect(page.locator(f'section.house-room[data-room="{room}"]')).to_be_visible()


def check_menu_bar(page):
    bar = page.locator("#house-toolbar")
    room = page.locator('.scene[data-room="Playroom"]')
    expect(room).to_be_visible()
    expect(bar.locator("nav button")).to_have_text(["File", "Options", "Go To", "Babyz", "Voice Rec", "Tools", "Web", "Help"])
    expect(bar.locator("#house-backup-now")).to_be_visible()
    right_tap = bar.locator("#house-right-tap")
    if page.evaluate("matchMedia('(any-pointer:coarse)').matches"):
        expect(right_tap).to_be_visible()
    else:
        expect(right_tap).to_be_hidden()
    before = room.bounding_box()
    house_box = page.locator("#babyz-house").bounding_box()
    assert before["y"] >= bar.bounding_box()["height"] - 1
    assert before["y"] + before["height"] <= page.viewport_size["height"] + 1
    assert house_box["y"] + house_box["height"] <= before["y"] + before["height"] + 3
    assert bar.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    for menu in ("files", "settings", "goto", "babies-menu", "speech-menu", "tools-menu", "web-menu", "help-menu"):
        open_menu(page, menu)
        assert room.bounding_box() == before
    open_menu(page, "web-menu")
    expect(page.locator("#house-web-games-item")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator(".house-menu:visible")).to_have_count(0)
    open_menu(page, "help")
    expect(page.locator("#house-help-room")).to_have_text("Playroom")
    progress = page.locator("#babyz-progress details")
    expect(progress).to_have_count(1)
    progress.locator("summary").click()
    expect(progress.locator("li")).to_have_count(4)
    expect(progress).to_contain_text("within reach")
    assert page.locator("#house-help").evaluate("""panel => {
        const send = concept => document.dispatchEvent(new CustomEvent("babyz-request", {detail: {concept}}));
        send(115);
        const fits = panel.innerText.includes("meat with gravy") && panel.scrollWidth <= panel.clientWidth + 1;
        send(-1);
        return fits && panel.scrollWidth <= panel.clientWidth + 1;
    }""")
    page.keyboard.press("Escape")
    open_menu(page, "welcome")
    expect(page.locator("#babyz-welcome-title")).to_have_text("Welcome to Babyz Reframed")
    expect(page.locator('#babyz-welcome-dialog [data-intro-changelog="true"]')).to_be_visible()
    expect(page.locator('#babyz-welcome-dialog [data-intro-discord="true"]')).to_be_visible()
    expect(page.locator('#babyz-welcome-dialog [data-intro-games="true"]')).to_be_visible()
    welcome_box = page.locator("#babyz-welcome-dialog").bounding_box()
    if before["height"] >= 360:
        assert welcome_box["y"] >= before["y"] and welcome_box["y"] + welcome_box["height"] <= before["y"] + before["height"]
    else:
        assert welcome_box["y"] >= 0 and welcome_box["y"] + welcome_box["height"] <= page.viewport_size["height"]
    page.keyboard.press("Escape")
    expect(page.locator("#babyz-welcome-dialog")).to_be_hidden()
    open_menu(page, "cleanup")
    cancel_btn = page.locator("#house-cleanup form[method=dialog] button:first-child")
    confirm_btn = page.locator("#house-cleanup-confirm")
    cancel_rest, confirm_rest = cancel_btn.bounding_box(), confirm_btn.bounding_box()
    cancel_btn.hover()
    assert cancel_btn.bounding_box() == cancel_rest
    confirm_btn.hover()
    assert confirm_btn.bounding_box() == confirm_rest
    page.keyboard.press("Escape")
    expect(page.locator("#house-cleanup")).to_be_hidden()
    corner_bar = room.locator(".house-bar")
    grip = room.locator("#house-bar-grip")
    ll_box = corner_bar.bounding_box()
    grip.focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowUp")
    tr_box = corner_bar.bounding_box()
    assert tr_box["x"] > before["x"] + before["width"] / 2 and tr_box["y"] < before["y"] + before["height"] / 2
    page.keyboard.press("ArrowLeft")
    page.keyboard.press("ArrowDown")
    assert corner_bar.bounding_box() == ll_box
    grip.focus()
    room.locator("#house-nav-button").focus()
    banner_el = page.locator("#house-banner")
    expect(banner_el).to_be_visible()
    expect(page.locator("#house-banner-label")).to_have_text("House Navigation")
    expect(page.locator("#house-banner-label")).to_have_css("color", "rgb(255, 255, 255)")
    banner_box = banner_el.bounding_box()
    assert banner_box["x"] >= before["x"] and banner_box["x"] + banner_box["width"] <= before["x"] + before["width"]
    assert banner_box["y"] >= before["y"] and banner_box["y"] + banner_box["height"] <= before["y"] + before["height"]
    if before["width"] >= 600:
        assert banner_box["x"] >= ll_box["x"] + ll_box["width"]
    page.locator("#house-web-button").click()
    expect(page.locator('#house-web-games a[href="/games/"]')).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#house-web")).to_be_hidden()


def name_baby(page, role):
    name = baby_name(role)
    open_menu(page, "babies")
    page.locator("#babyz-stock-name").fill(name)
    page.locator("#babyz-stock-form button[type=submit]").press("Enter")
    expect(page.locator("#babyz-storage-status")).to_contain_text(name)
    page.keyboard.press("Escape")
    expect(page.locator("#house-babies")).to_be_hidden()
    return name


def mouth_target(pose, held):
    return pose.evaluate("""(pose, bottle) => {
      const href = pose.getAttribute("href");
      const mouth = document.getElementById(href.slice(1)).dataset.suckleBall;
      if (!mouth || pose.getAttribute("display") === "none") return [href, null];
      const [x, y] = mouth.split(",").map(Number);
      const [hx, hy] = bottle.dataset.holdBall.split(",").map(Number);
      const [nx, ny] = bottle.dataset.nippleBall.split(",").map(Number);
      const p = new DOMPoint(x + hx - nx, y + hy - ny).matrixTransform(pose.getScreenCTM());
      return [href, [p.x, p.y]];
    }""", held)


def floor_point(pose):
    return pose.evaluate("""pose => {
      const svg = pose.ownerSVGElement;
      const x = Math.floor(svg.viewBox.baseVal.width * 0.4);
      const floor = Number(pose.dataset.roomFloors.split(",")[Math.floor(x / pose.dataset.floorCell)]);
      const p = new DOMPoint(x, floor + 30).matrixTransform(svg.getScreenCTM());
      return {x:p.x, y:p.y};
    }""")


def pickup_point(page, pose, *, touch=False):
    for _ in range(60):
        page.clock.run_for(120)
        point = pose.evaluate("""(pose, touch) => {
          if (pose.getAttribute("display") === "none") return null;
          const frame = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
          if (!frame.grabCenter || !frame.hitBalls) return null;
          const [cx, cy] = frame.grabCenter.split(",").map(Number);
          const room = pose.closest(".scene");
          const matrix = pose.getScreenCTM();
          for (const [, x, y, radius] of JSON.parse(frame.hitBalls).sort((a, b) => b[3] - a[3])) {
            if (radius < 4 || Math.abs(x - cx) > 70 || Math.abs(y - cy) > 70) continue;
            const p = new DOMPoint(x, y).matrixTransform(matrix);
            // On a fitted phone a fractional ball centre can round onto the toy beside it.
            // Aim at a whole client pixel and keep the contact inside the same pickup ball.
            const px = touch ? Math.round(p.x) : p.x, py = touch ? Math.round(p.y) : p.y;
            function free(dx, dy) {
              const target = document.elementFromPoint(px + dx, py + dy);
              return target?.closest(".scene") === room &&
                !target.closest("input,button,.movable-toy,.diaper-genie,#babyz-chest,#house-controls");
            }
            // Chromium can redirect a finger press to a nearby interactive image.
            // Keep controls clear of the finger, even for a small pickup ball.
            const finger = [-14, 0, 14];
            if (touch && !finger.every(dx => finger.every(dy => free(dx, dy)))) continue;
            function clear(dx, dy) {
              if (!free(dx, dy)) return false;
              if (!touch) return true;
              const local = new DOMPoint(px + dx, py + dy).matrixTransform(matrix.inverse());
              const bx = Math.floor(local.x), by = Math.floor(local.y);
              return Math.abs(bx - x) < radius && Math.abs(by - y) < radius &&
                bx >= cx - 75 && bx < cx + 75 && by >= cy - 75 && by < cy + 75;
            }
            const offsets = touch ? [-2, 0, 2] : [0];
            if (offsets.every(dx => offsets.every(dy => clear(dx, dy)))) return [px, py];
          }
          return null;
        }""", touch)
        if point:
            break
    if not point:
        details = pose.evaluate("""pose => {
          const frame = document.getElementById(pose.getAttribute("href").slice(1))?.dataset;
          const [x, y] = (frame?.grabCenter ?? "0,0").split(",").map(Number);
          const target = new DOMPoint(x, y).matrixTransform(pose.getScreenCTM());
          const under = document.elementsFromPoint(target.x, target.y).slice(0, 5);
          return {frame: pose.getAttribute("href"), position: pose.getAttribute("transform"),
            contact: [target.x, target.y], grab: frame?.grabCenter,
            under: under.map(node => node.closest(".movable-toy")?.id || node.id || node.localName)};
        }""")
        raise AssertionError(f"No reachable baby in the room. {details}")
    return point


def seat_in_kitchen(page):
    # As in the authored Kitchen, step the clock so the baby cannot turn between aiming and pressing.
    # The stock room and the baby's frames supply the positions, including the random walk into the room.
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=5))
    pose = page.locator("#room-entry-pose")
    scene = page.locator('.scene[data-room="Kitchen"]')
    scene.evaluate('room => room.scrollIntoView({block: "center"})')
    point = pickup_point(page, pose)
    page.mouse.move(*point)
    page.mouse.down()
    expect(pose).to_have_attribute("data-held", "true")
    # The hand holds the center of the drawn baby. Release it above the seat to start the high-chair drop.
    page.mouse.move(*pose.evaluate("""pose => {
      const [x, y] = pose.closest(".scene").dataset.chairSit.split(",").map(Number);
      const p = new DOMPoint(x, y - 50).matrixTransform(pose.ownerSVGElement.getScreenCTM());
      return [p.x, p.y];
    }"""))
    page.mouse.up()
    expect(pose).to_have_attribute("href", "#chair-drop-0")
    for _ in range(90):
        page.clock.run_for(30)
        if pose.get_attribute("href").startswith("#chair-sit-"):
            break
    else:
        raise AssertionError(f"The baby did not sit down: {pose.get_attribute('href')}")
    return pose


def feed(page):
    pose = seat_in_kitchen(page)
    bottle = page.locator("#milk-bottle")
    care = page.locator("#baby-care")
    # The seated state first accepts a bottle on its fourth update. Put its nipple over the mouth then.
    page.clock.run_for(60)
    page.locator("#milk-bottle > rect").hover()
    page.mouse.down()
    expect(bottle).to_have_attribute("data-held", "true")
    _, point = mouth_target(pose, bottle.element_handle())
    page.mouse.move(*point)
    # Record fullness right before the real meal. A biorhythm update can change it during the animation.
    care.evaluate("""output => document.addEventListener("babyz-meal", event => {
      window.meal = [Number(output.dataset.fullness), event.detail.flavor];
    }, {capture: true, once: true})""")
    for _ in range(120):
        page.clock.run_for(30)
        if page.evaluate("!!window.meal"):
            break
    else:
        raise AssertionError(f"No meal at {pose.get_attribute('href')}, bottle at {bottle.get_attribute('data-hand')}")
    before, flavor = page.evaluate("window.meal")
    assert flavor == 5
    expect(care).to_have_attribute("data-fullness", str(before + 4))
    stamp = care.get_attribute("data-last-meal-time")
    assert int(stamp) > 0
    page.mouse.up()
    check_stains(page)
    page.clock.resume()
    return stamp


def back_up(page):
    open_menu(page, "files")
    with page.expect_download() as pending:
        page.locator("#babyz-back-up").press("Enter")
    archive = pending.value
    return {"name": archive.suggested_filename, "mimeType": "application/zip", "buffer": archive.path().read_bytes()}


def restore(page, archive):
    open_menu(page, "files")
    with page.expect_file_chooser() as chooser:
        page.locator("#babyz-restore").press("Enter")
    # A later care tick can replace the reason a restore was refused.
    page.locator("#babyz-storage-status").evaluate("""status => {
      window.restoreMessages = [];
      new MutationObserver(() => window.restoreMessages.push(status.textContent))
        .observe(status, {childList: true});
    }""")
    try:
        with page.expect_navigation(timeout=60000):
            chooser.value.set_files(archive)
    except PlaywrightTimeoutError as error:
        messages = page.evaluate("window.restoreMessages?.slice(0, 6)")
        raise RuntimeError(f"Restore did not reload the house. Storage messages {messages!r}") from error
    wait_house_ready(page)


def check_voices(page):
    """The house has a playable first greeting for all three child scripts, with matching mouth frames."""
    greetings = page.locator("#held-audio").evaluate("""data => {
      const bank = JSON.parse(data.textContent).script;
      return ["23", "SH-23", "CR-23"].map(key => {
        const group = document.getElementById("layered-" + key);
        const sound = group.querySelector('[data-script="0"]').dataset;
        const lengths = group.dataset.frames.split(",").map(Number);
        const mouth = group.dataset.poses.split(";").map(script => script.split(":")[1].split(",").length);
        return [lengths.length, lengths[0], sound.layerFrame, sound.sound, lengths.every((v, i) => mouth[i] === v),
                bank.clips[bank[sound.sound][0]]];
      });
    }""")
    assert [row[:-1] for row in greetings] == [
        [10, 11, "1", "118", True], [8, 14, "2", "SH:118", True], [10, 13, "0", "CR:122", True]]
    urls = {row[-1] for row in greetings}
    assert len(urls) == 3 and all(url and url.startswith("./assets/") for url in urls)
    for url in urls:
        clip = page.request.get(urljoin(page.url, url), timeout=10000)
        assert clip.ok and clip.body()[:4] in (b"fLaC", b"RIFF"), url


def check_entry_scripts(page):
    # The floor hit uses the standing fall's poses with its own movement sound and gesture.
    hit = page.locator("#baby-scripts").evaluate("""node => {
      const {actions, variants, standing} = JSON.parse(node.dataset.scripts);
      const prefix = variants[673][0];
      const frames = Array.from({length: 16}, (_, i) => document.getElementById(prefix + i).dataset);
      const gestures = actions[674].map(([op]) => op[1]);
      return [actions[672][0][0], standing.before[prefix][0], frames[0].states,
              frames.map(frame => Number(frame.liveFrame)), Number(frames[0].cueMask), frames[2].scuffle,
              gestures, gestures.every(n => document.getElementById("layered-" + n)?.dataset.poses)];
    }""")
    assert hit == [["playAction2", 673, 1], [["playAction2", 674, 1]], "1,48", list(range(455, 471)),
                   1 << 24, "true", [111, 111, 111, 118, 108, 109, 110], True], hit

    # Each baby has a fixed 150-word script table. Inspect the live first frame of each strip before
    # its timer advances. The first three choices share their frames, the fourth has its own strip.
    # Developer inspection controls must stay absent from the house page.
    assert page.locator("#baby-pose-view, #baby-save-copy, #pose-play, #pose-frame").count() == 0
    result = page.evaluate("""() => {
      const seen = {};
      const pose = document.getElementById("room-entry-pose");
      for (let i = 0; i < 150; i++) {
        pose.babyzReplayEntry();
        const variant = pose.dataset.entryVariant;
        const href = pose.getAttribute("href");
        const frame = document.getElementById(href.slice(1));
        const rows = document.querySelectorAll("#baby-pose g:not([display])");
        const shown = rows[0].dataset;
        const aligned = rows.length === 1 && (shown.frame ?? shown.alternateFrame) === frame.dataset.liveFrame;
        seen[variant] = [href, Boolean(frame.dataset.holdCenter), frame.dataset.states, aligned];
        if (Object.keys(seen).length === 4) break;
      }
      return seen;
    }""")
    assert result == {str(i): ["#entry-alternate-0" if i == 3 else "#entry-reference-0", True, "24,24", True]
                      for i in range(4)}, result


def check_progress(page):
    check_voices(page)
    panel = page.locator("#babyz-storage")
    identity = panel.get_attribute("data-adoption-id")
    assert identity

    choices = page.locator("#babyz-stock-appearance")
    options = choices.locator("option").evaluate_all("list => list.map(option => option.value)")
    lids = page.locator("#baby-live").evaluate("""data => {
      const forms = JSON.parse(data.textContent).appearances.forms;
      return Object.fromEntries(Object.entries(forms).map(([code, entry]) => [code, entry.lids]));
    }""")
    assert len(lids) == 16 and sorted(options) == ["", *sorted(lids)]
    # Several styles use the default baby's lid colors. Pick two that expose a stale drawing.
    default_lid = page.locator("#baby-eyes").get_attribute("data-upper")
    selected = next(code for code in options if code and lids[code]["upper"] != default_lid)
    other_look = next(code for code in options if code and
                      lids[code]["upper"] not in (default_lid, lids[selected]["upper"]))

    def check_kept(room, name, stamp, appearance, baby_id=identity):
        expect(page.locator("#house-room")).to_have_text(room)
        expect(panel).to_have_attribute("data-adoption-id", baby_id)
        expect(page.locator("#babyz-stock-name")).to_have_value(name)
        expect(choices).to_have_value(appearance)
        expect(page.locator("#baby-care")).to_have_attribute("data-last-meal-time", stamp)
        if appearance:
            expect(page.locator("#baby-live")).to_have_attribute("data-appearance", appearance)
            for color in ("upper", "skin"):
                expect(page.locator("#baby-eyes")).to_have_attribute(f"data-{color}", lids[appearance][color])

    first_name = name_baby(page, "house")
    visit(page, "Nursery")
    first_stamp = page.locator("#baby-care").get_attribute("data-last-meal-time")
    # A tab may outlive the server's retained builds before the player first uses Back Up.
    # Routing also disables the HTTP cache. Only modules already loaded in this tab can help.
    retired = re.compile(r"/babyz/assets/[0-9a-f]{64}\.(?:m?js|json)$")
    page.route(retired, lambda route: route.fulfill(status=404))
    try:
        initial = back_up(page)
    finally:
        page.unroute(retired)
    open_menu(page, "babies")
    choices.select_option(selected)
    new_name = baby_name("renamed")
    page.locator("#babyz-stock-name").fill(new_name)
    with page.expect_navigation(timeout=60000):
        page.locator("#babyz-stock-form button[type=submit]").click()
    wait_house_ready(page)
    check_kept("Nursery", new_name, first_stamp, selected)
    visit(page, "Kitchen")
    stamp = feed(page)
    assert stamp != first_stamp
    page.reload(timeout=60000)
    start_babyz(page)
    check_kept("Kitchen", new_name, stamp, selected)
    # The entry page revalidates, but a hashed module must still be available without a network request.
    cached = page.locator('script[type="module"][src]').first.evaluate("""async script => {
      const response = await fetch(script.src, {cache: "only-if-cached", mode: "same-origin"});
      const bytes = await response.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
      return [response.status, response.headers.get("cache-control"), script.src, hash];
    }""")
    status, policy, url, digest = cached
    assert status == 200 and "immutable" in (policy or "") and f"/babyz/assets/{digest}." in url, cached
    fed = back_up(page)
    visit(page, "Family Room")
    page.evaluate("""value => {
      localStorage.setItem("petz-check", value);
      localStorage.setItem("oddballz.check", value);
    }""", new_name)
    for archive, room, name, meal, appearance in (
        (initial, "Nursery", first_name, first_stamp, ""),
        (fed, "Kitchen", new_name, stamp, selected),
    ):
        restore(page, archive)
        check_kept(room, name, meal, appearance)
        assert page.evaluate("[localStorage.getItem('petz-check'), localStorage.getItem('oddballz.check')]") == [
            new_name, new_name]

    # General Options previews never change the room until OK.
    open_options = page.locator("#house-options-button")
    options = page.locator("#house-options")
    open_menu(page, "settings")
    open_options.click()
    chest = options.locator("#babyz-chest-choice")
    previous = chest.input_value()
    chest.select_option("Hippo" if previous != "Hippo" else "Frog")
    options.locator("#babyz-sounds").uncheck()
    expect(options.locator("#babyz-area-sounds")).to_be_disabled()
    options.locator("#babyz-auto-save").check()
    options.locator("#house-bubbles-off").check()
    page.keyboard.press("Escape")
    open_menu(page, "settings")
    open_options.click()
    expect(chest).to_have_value(previous)
    expect(options.locator("#babyz-sounds")).to_be_checked()
    expect(options.locator("#babyz-auto-save")).not_to_be_checked()
    expect(options.locator("#house-bubbles-off")).not_to_be_checked()
    options.locator("#house-tips").uncheck()
    options.get_by_role("button", name="OK").click()
    expect(options).to_be_hidden()
    assert page.evaluate("localStorage.getItem('babyz:tips')") == "false"

    # The bar must work in a rebuilt room after travel and restore. Help follows
    # the visible room. Cancelling adoption leaves the first baby's inputs alone.
    page.locator("#house-help-button").press("Enter")
    expect(page.locator("#house-help-room")).to_have_text("Kitchen")
    expect(page.locator("#house-help-hints")).to_have_text(
        page.locator('section.house-room[data-room="Kitchen"] > p').first.inner_text())
    page.keyboard.press("Escape")
    page.locator("#house-adopt-button").click()
    expect(page.locator("#house-adopt")).to_be_visible()
    preview = page.locator("#house-adopt-portrait")
    another = page.locator("#house-adopt-variation")
    expect(preview).to_be_visible()
    expect(another).to_be_disabled()
    face = "canvas => canvas.toDataURL()"
    default_face = preview.evaluate(face)
    appearance = page.locator("#house-adopt-appearance")
    appearance.select_option(selected)
    expect(another).to_be_enabled()
    another.click()
    assert preview.evaluate("""canvas =>
      canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)""")
    appearance.select_option("")
    expect(another).to_be_disabled()
    assert preview.evaluate(face) == default_face
    page.locator("#house-adopt-name").fill(new_name)
    page.locator("#house-adopt button[type=submit]").click()
    expect(page.locator("#house-adopt-error")).to_contain_text("another name")
    page.locator("#house-adopt button", has_text="Cancel").click()
    expect(page.locator("#babyz-stock-name")).to_have_value(new_name)
    expect(choices).to_have_value(selected)
    other_name = baby_name("second")
    page.locator("#house-adopt-button").press("Enter")
    page.locator("#house-adopt-name").fill(other_name)
    page.locator("#house-adopt-appearance").select_option(other_look)
    review = page.locator("#house-adopt button[type=submit]")
    review.click()
    certificate = page.locator("#babyz-certificate")
    expect(certificate).to_be_visible()
    expect(certificate.locator("img")).to_have_js_property("naturalWidth", 605)
    expect(certificate.locator("svg path").first).to_be_visible()
    expect(page.locator("#adoption-names")).to_have_text(other_name)
    expect(page.locator("#adoption-pledge")).to_contain_text(other_name)
    page.locator("#adoption-cancel").click()
    expect(page.locator("#house-adopt-name")).to_have_value(other_name)
    expect(panel).to_have_attribute("data-adoption-id", identity)
    review.click()
    with page.expect_navigation(timeout=60000):
        page.locator("#adoption-confirm").click()
    wait_house_ready(page)
    other_id = panel.get_attribute("data-adoption-id")
    assert other_id and other_id != identity
    dislike = page.evaluate("""id => JSON.parse(localStorage.getItem("babyz:adoption:" + id)).dislikedFood ?? null""",
                            other_id)
    assert dislike is None or dislike in range(109, 117)
    preference = str(dislike) if dislike is not None else None
    assert panel.get_attribute("data-disliked-foods") == preference
    if page.locator("#house-room").inner_text() != "Nursery":
        visit(page, "Nursery")
    check_kept("Nursery", other_name, first_stamp, other_look, other_id)
    roster = page.locator("#babyz-stock-list")
    expect(roster.locator("option")).to_have_count(2)
    expect(roster).to_have_value(other_id)

    # A newly loaded room can name the active baby before its first pose has appeared.
    expect(page.locator("#room-entry-pose")).to_be_visible()
    shutter = page.locator("#house-camera-button")
    expect(shutter).to_be_visible()
    page.evaluate("""() => {
      window.cameraEvents = [];
      for (const type of ["babyz-house-camera-press", "babyz-camera-shutter"]) {
        document.addEventListener(type, () => cameraEvents.push(type), {once: true});
      }
      const status = document.getElementById("babyz-storage-status");
      new MutationObserver(() => cameraEvents.push(status.textContent)).observe(status, {childList: true});
    }""")
    shutter.press("Enter")
    camera = page.locator("#babyz-camera")
    try:
        camera.wait_for(state="visible")
    except PlaywrightTimeoutError as error:
        events = page.evaluate("window.cameraEvents.slice(0, 6)")
        raise RuntimeError(f"Camera did not open after the baby entered. Events {events!r}") from error
    help_button = camera.get_by_role("button", name="Help")
    help_button.click()
    help_page = page.get_by_role("dialog", name="Camera Button")
    expect(help_page).to_contain_text("Put in Babybook")
    expect(help_page).to_contain_text("Put in new picture frame")
    page.keyboard.press("Escape")
    expect(help_page).to_be_hidden()
    expect(camera).to_be_visible()
    expect(help_button).to_be_focused()
    camera.get_by_role("button", name="Put in Babybook").click()
    book = page.locator("#babyz-book")
    expect(book).to_have_accessible_name(f"Baby Book for {other_name}")
    caption = book.get_by_role("textbox", name="Caption")
    caption.fill("First day in the Nursery")
    both = back_up(page)

    def switch_to_first():
        open_menu(page, "babies")
        roster.select_option(value=identity)
        expect(roster.locator("option:checked")).to_contain_text(new_name)
        with page.expect_navigation(timeout=60000):
            page.locator("#babyz-stock-switch").click()
        wait_house_ready(page)
        check_kept("Kitchen", new_name, stamp, selected)
        assert panel.get_attribute("data-disliked-foods") is None

    # Change both names and the active baby so keeping existing browser records cannot pass as a restore.
    renamed = name_baby(page, "second renamed")
    expect(book).to_have_accessible_name(f"Baby Book for {renamed}")
    caption.fill("After the backup")
    book.get_by_role("button", name="Close").press("Enter")
    switch_to_first()
    name_baby(page, "first renamed")
    restore(page, both)
    expect(roster).to_have_value(other_id)
    expect(roster.locator("option:checked")).to_contain_text(other_name)
    check_kept("Nursery", other_name, first_stamp, other_look, other_id)
    assert panel.get_attribute("data-disliked-foods") == preference

    # Choose the first baby while playing with the second. Only a confirmed visit changes the roster.
    open_menu(page, "grandma")
    home = page.locator("#babyz-grandma-home")
    expect(home).to_have_value(other_id)
    home.select_option(identity)
    messages = []

    def cancel_visit(dialog):
        messages.append(dialog.message)
        dialog.dismiss()

    page.once("dialog", cancel_visit)
    page.locator("#babyz-grandma-send").click()
    assert len(messages) == 1 and new_name in messages[0]
    expect(roster.locator("option")).to_have_count(2)
    page.once("dialog", lambda dialog: dialog.accept())
    with page.expect_navigation(timeout=60000):
        page.locator("#babyz-grandma-send").click()
    wait_house_ready(page)
    expect(roster).to_have_value(other_id)
    expect(roster.locator("option")).to_have_count(1)
    open_menu(page, "grandma")
    expect(page.locator("#babyz-grandma-send")).to_be_enabled()
    expect(page.locator("#babyz-grandma-send-all")).to_be_enabled()
    expect(page.locator("#babyz-grandma-list")).to_have_value(identity)
    expect(page.locator("#babyz-grandma-bring")).to_be_enabled()
    page.once("dialog", lambda dialog: dialog.accept())
    with page.expect_navigation(timeout=60000):
        page.locator("#babyz-grandma-send-all").click()
    wait_house_ready(page)
    expect(roster.locator("option")).to_have_count(0)
    expect(page.locator("#room-entry-pose")).to_be_hidden()
    open_menu(page, "grandma")
    expect(page.locator("#babyz-grandma-send")).to_be_disabled()
    expect(page.locator("#babyz-grandma-send-all")).to_be_disabled()
    expect(page.locator("#babyz-grandma-list option")).to_have_count(2)
    page.locator("#babyz-grandma-list").select_option(other_id)
    with page.expect_navigation(timeout=60000):
        page.locator("#babyz-grandma-bring").click()
    wait_house_ready(page)
    expect(roster).to_have_value(other_id)
    expect(roster.locator("option")).to_have_count(1)
    open_menu(page, "files")
    page.locator("#babyz-local-files-open").click()
    manager = page.get_by_role("dialog", name="File Manager")
    manager.locator('[data-local-files-folder="grandma"]').click()
    row = manager.locator('[data-local-files-row]').filter(has_text=new_name)
    row.click()
    with page.expect_download() as pending:
        manager.get_by_role("button", name="Download", exact=True).click()
    assert pending.value.suggested_filename == "Babyz-" + new_name + ".babyz.json"
    expect(roster).to_have_value(other_id)
    # Observe the actual room's carry and landing even if loading the rest of the page
    # takes longer than the return. Only watch this navigation.
    page.evaluate("sessionStorage.setItem('observe-return', '1')")
    page.add_init_script("""if (window === top && sessionStorage.getItem("observe-return")) {
      sessionStorage.removeItem("observe-return");
      window.returnFrames = [];
      document.addEventListener("babyz-baby-frame", function record({detail: {place}}) {
        if (place.id !== "room-entry-pose") return;
        const frame = place.getAttribute("href");
        if (frame === "#held-reference-0" || frame === "#landing-0") window.returnFrames.push(frame);
        if (frame === "#landing-0") document.removeEventListener("babyz-baby-frame", record);
      });
    }""")
    with page.expect_navigation(timeout=60000):
        manager.get_by_role("button", name="Bring Home", exact=True).click()
    wait_house_ready(page)
    check_kept("Kitchen", new_name, stamp, selected)
    page.wait_for_function("() => window.returnFrames.includes('#landing-0')", timeout=10000)
    assert page.evaluate("window.returnFrames") == ["#held-reference-0", "#landing-0"]
    expect(roster.locator("option")).to_have_count(2)

    playmate = page.locator('.scene[data-room="Kitchen"] svg[data-playmate]')
    expect(playmate).to_have_attribute("aria-label", other_name)
    expect(playmate.locator("use[data-playmate]")).to_be_visible()

    # The second baby has joined the visitor. Its original book still opens by name.
    open_menu(page, "files")
    page.locator("#babyz-book-open").click()
    chooser = page.get_by_role("dialog", name="Choose Baby Book")
    expect(chooser.locator("option")).to_have_count(2)
    chooser.locator("select").select_option(label=other_name)
    chooser.get_by_role("button", name="OK").click()
    expect(book).to_have_accessible_name(f"Baby Book for {other_name}")
    expect(caption).to_have_value("First day in the Nursery")
    book.get_by_role("button", name="Close").press("Enter")


def check_crib(page):
    """Set a tired baby in the Nursery crib and leave it there during a trip."""
    visit(page, "Nursery")
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=1))
    pose = page.locator("#room-entry-pose")
    pose.evaluate('p => p.closest(".scene").scrollIntoView({block: "center"})')
    page.mouse.move(*pickup_point(page, pose))
    page.mouse.down()
    expect(pose).to_have_attribute("data-held", "true")
    # The crib tests ball 70 rather than the cursor. Aim the held frame at the middle of a ledge.
    x, y, seat = pose.evaluate("""pose => {
      const frame = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
      const [hx, hy] = frame.holdCenter.split(",").map(Number);
      const [bx, by] = frame.landingBall.split(",").map(Number);
      const [left, top, right, bottom, x, y] =
        pose.closest(".scene").dataset.cribLedges.split(";")[0].split(",").map(Number);
      const point = new DOMPoint((left + right) / 2 + hx - bx, (top + bottom) / 2 + hy - by)
        .matrixTransform(pose.ownerSVGElement.getScreenCTM());
      window.crib = {sounds: [], gains: [], energy: Number(document.getElementById("baby-energy").dataset.energy)};
      document.addEventListener("babyz-crib-sound", e => crib.sounds.push(e.detail));
      document.addEventListener("babyz-care-fields", e => {
        if (!Number.isInteger(e.detail.energy)) return;
        crib.gains.push(e.detail.energy - crib.energy);
        crib.energy = e.detail.energy;
      });
      return [point.x, point.y, [x, y]];
    }""")
    page.mouse.move(x, y)
    page.mouse.up()
    expect(pose).to_have_attribute("href", "#landing-0")
    assert pose.evaluate('p => p.ownerSVGElement.nextElementSibling.matches("img[data-crib-front]")')
    page.clock.run_for(26 * 30)
    assert pose.evaluate("""pose => {
      const frame = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
      const [bx, by] = frame.landingBall.split(",").map(Number);
      const origin = pose.transform.baseVal.consolidate().matrix;
      return [origin.e + bx, origin.f + by];
    }""") == seat
    sounds = page.evaluate("window.crib.sounds")
    assert len(sounds) == 1 and sounds[0] in range(7), sounds
    seen = set()
    for _ in range(70):
        page.clock.run_for(300)
        frame = pose.get_attribute("href")
        seen.add(frame)
        if frame.startswith("#crib-sleep-") and page.evaluate("window.crib.gains.includes(2)"):
            break
    else:
        raise AssertionError(f"No crib nap after {len(seen)} frames, last {frame}, care {page.evaluate('crib')}")
    assert any(frame.startswith("#crib-sit-") for frame in seen), seen
    energy = page.evaluate("window.crib.energy")
    expect(page.locator("#baby-energy")).to_have_text(f"Energy: {energy}")
    page.clock.resume()
    visit(page, "Kitchen")
    expect(pose).to_have_attribute("display", "none")
    return int(page.locator("#baby-energy").get_attribute("data-energy"))


def check_import(page):
    # Each run constructs a complete save. The file and assertions take the name from its header.
    live = page.locator("#baby-live")
    # Take the untextured rows from the actual stock model. Give the saved face and lids distinct colors.
    rows, skin, upper = live.evaluate("""data => {
      const {palette, appearances} = JSON.parse(data.textContent);
      const {form, sizeDifferences, headBall, lids} = appearances.forms.BRB;
      const rows = form.balls.slice(0, form.baseBallCount).map((b, i) =>
        [i === headBall ? 43 : b.fill, b.outlineColor, -1, b.fuzz, b.outline, sizeDifferences[i],
         8, i === headBall || b.texture == null ? -1 : 1].join(", "));
      if (palette[43] === lids.skin || palette[41] === lids.upper) throw Error("Choose distinct saved colors.");
      return [rows, palette[43], palette[41]];
    }""")
    cache = ("[Texture List]\n[Ballz Info]\n" + "\n".join(rows) + "\n[256 Eyelid Color]\n41\n").encode("ascii")
    socks = "Dark Blue Socks"
    art = page.locator("#babyz-wardrobe").evaluate("(data, name) => JSON.parse(data.textContent)[name].art", socks)
    source = house_save(page.evaluate("Math.floor(Date.now() / 1000)"), cache=cache, worn={7: (socks, art)}, energy=20)
    name = source[2:0x102].split(b"\0", 1)[0].decode("cp1252")
    roster = page.locator("#babyz-stock-list")
    before = roster.input_value()
    download = page.locator("#babyz-download-baby")
    expect(download).to_have_js_property("hidden", True)
    questions = []

    def accept(dialog):
        questions.append(dialog.message)
        dialog.accept()

    page.once("dialog", accept)
    open_menu(page, "babies")
    with page.expect_file_chooser() as picker:
        page.locator("#babyz-stock-import").click()
    with page.expect_navigation(timeout=60000):
        picker.value.set_files({"name": name + ".baby", "mimeType": "application/octet-stream", "buffer": source})
    wait_house_ready(page)
    assert len(questions) == 1 and name in questions[0] and "BRB" in questions[0]
    assert "basic care" not in questions[0]
    expect(roster.locator("option")).to_have_count(3)
    imported = roster.input_value()
    assert imported != before
    expect(page.locator("#babyz-stock-name")).to_have_value(name)
    expect(live).to_have_attribute("data-appearance", "BRB")
    saved_seed, = struct.unpack_from("<I", source, 0x484)
    expect(live).to_have_attribute("data-seed", str(saved_seed))
    assert live.evaluate("data => JSON.parse(data.dataset.clothes).worn") == [socks]
    eyes = page.locator("#baby-eyes")
    expect(eyes).to_have_attribute("data-skin", skin)
    expect(eyes).to_have_attribute("data-upper", upper)
    expect(page.locator("#babyz-storage")).to_have_attribute("data-age", "12")
    expect(page.locator("#house-room")).to_have_text("Kitchen")
    stamp = feed(page)
    saved = back_up(page)
    open_menu(page, "babies")
    portrait = page.locator("#babyz-stock-portrait")
    expect(portrait).to_be_visible()
    # Only the selected baby changes here. Neither choice should start a visit or replace a saved headshot.
    imported_picture = portrait.evaluate("canvas => canvas.toDataURL()")
    roster.select_option(value=before)
    expect(portrait).to_be_visible()
    assert portrait.evaluate("canvas => canvas.toDataURL()") != imported_picture
    expect(page.locator("#babyz-stock-name")).to_have_value(name)
    with page.expect_navigation(timeout=60000):
        page.locator("#babyz-stock-switch").click()
    wait_house_ready(page)
    expect(download).to_have_js_property("hidden", True)
    restore(page, saved)
    expect(roster).to_have_value(imported)
    assert live.evaluate("data => JSON.parse(data.dataset.clothes).worn") == [socks]
    energy = check_crib(page)
    expect(eyes).to_have_attribute("data-skin", skin)
    expect(eyes).to_have_attribute("data-upper", upper)
    expect(page.locator("#baby-care")).to_have_attribute("data-last-meal-time", stamp)
    open_menu(page, "files")
    with page.expect_download() as pending:
        download.click()
    assert pending.value.suggested_filename == name + ".baby"
    result = pending.value.path().read_bytes()
    assert struct.unpack_from("<i", result, 0x470)[0] == int(stamp)
    assert struct.unpack_from("<I", result, 0x484)[0] == saved_seed
    assert struct.unpack_from("<i", result, 0xde8)[0] == energy
    assert result[:0x31c] == source[:0x31c] and result[0x320:0x435] == source[0x320:0x435]
    portraits = source.rindex(b"pfmagic2\0")
    assert result[portraits:] == source[portraits:]
    assert result.count(cache) == 2
    assert fr"\Resource\Clothes\{socks}.clo".encode("ascii") in result
    check, body = struct.unpack_from("<HH", result, 0x31c)
    assert sum(result[:0x31c] + result[0x31e:0x435]) & 0xffff == check
    assert sum(result[0x435:portraits]) & 0xffff == body
    open_menu(page, "files")
    page.once("dialog", accept)
    with page.expect_download() as pending:
        page.locator("#babyz-download-portrait").click()
    assert "new picture" in questions[-1]
    updated = pending.value.path().read_bytes()
    _, (picture, dependent) = saved_body_and_portraits(updated)
    assert dependent == saved_body_and_portraits(source)[1][1]
    width, height, pixels, _ = indexed_bitmap(picture)
    assert (width, height) == (200, 150)
    assert pixels[0] == 177 and pixels[75 * width + 100] != 177
    assert updated.count(cache) == 2

    # The imported baby stayed asleep in the Nursery. Add and remove a guest
    # from the Kitchen without moving the sleeper or restarting a visit.
    friend = roster.evaluate("(select, id) => [...select.options].find(option => option.value === id).textContent", before)
    pose = page.locator("#room-entry-pose")
    sleeping = page.locator('.scene[data-room="Nursery"] use[data-house-baby=""]')
    visits = page.locator("#babyz-storage").get_attribute("data-visits")
    for joining in (True, False):
        apply_guests(page, (friend,), joining, room="Kitchen")
        expect(pose).to_have_attribute("data-baby-absent", "true")
        expect(pose).to_have_attribute("display", "none")
        expect(sleeping).to_have_attribute("href", re.compile("^#crib-(sleep|stir)-"))
        expect(page.locator("#babyz-storage")).to_have_attribute("data-visits", visits)
        expect(page.locator("#baby-energy")).to_have_attribute("data-energy", str(energy))
        if joining:
            expect(page.locator('.scene[data-room="Kitchen"] use[data-playmate]')).to_be_visible()
    visit(page, "Nursery")
    expect(pose).to_be_visible()
    expect(pose).to_have_attribute("href", re.compile("^#crib-"))
    page.reload(timeout=60000)
    start_babyz(page)
    expect(pose).not_to_have_attribute("data-baby-absent", "true")
    expect(pose).to_be_visible()

    # Use a pre-rename retake to restore the selected import. Its name, ID and dependent stay put.
    renamed = name_baby(page, "new")
    page.once("dialog", accept)
    restore(page, {"name": name + ".baby", "mimeType": "application/octet-stream", "buffer": updated})
    assert name in questions[-1] and renamed in questions[-1]
    expect(roster).to_have_value(imported)
    expect(page.locator("#babyz-stock-name")).to_have_value(renamed)
    open_menu(page, "files")
    with page.expect_download() as pending:
        download.click()
    restored = pending.value.path().read_bytes()
    assert restored[2:0x102].split(b"\0", 1)[0].decode("cp1252") == renamed
    assert restored[0x320:0x330] == source[0x320:0x330]
    assert saved_body_and_portraits(restored)[1][1] == dependent


def check_code_adoption(page):
    first, other = baby_name("first twin"), baby_name("two")
    roster = page.locator("#babyz-stock-list")
    before = roster.input_value()
    count = roster.locator("option").count()
    open_menu(page, "code")
    page.locator("#babyz-code").fill(TWIN_CODE)
    expect(page.locator("#babyz-code-info")).to_contain_text("Twins")
    page.locator("#babyz-code-name").fill(first)
    page.locator("#babyz-code-twin").fill(other)
    adopt = page.locator("#babyz-code-form button[type=submit]")
    # Refuse the second wardrobe write on this page only. Publishing either twin would orphan its sibling.
    page.evaluate("""() => {
      const write = Storage.prototype.setItem;
      let outfits = 0;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("babyz:clothes:") && ++outfits === 2) {
          Storage.prototype.setItem = write;
          throw new Error("Wardrobe quota");
        }
        write.call(this, key, value);
      };
    }""")
    adopt.click()
    pictures = page.locator("#adoption-portraits svg")
    expect(pictures).to_have_count(2)
    # The game draws the eyes into the portrait. No plain circle can cover either baby's eyelids.
    expect(pictures.locator("circle[data-iris]")).to_have_count(0)
    for portrait in pictures.all():
        assert portrait.locator("path").count() > 1
    confirm = page.locator("#adoption-confirm")
    confirm.click()
    expect(page.locator("#adoption-error")).to_have_text("Wardrobe quota")
    expect(roster).to_have_value(before)
    assert page.evaluate('sessionStorage.getItem("babyz:playmates")') is None
    with page.expect_navigation(timeout=60000):
        confirm.click()
    wait_house_ready(page)
    expect(roster.locator("option")).to_have_count(count + 2)
    identity = roster.input_value()
    for name in (first, other):
        if name == other:
            open_menu(page, "babies")
            roster.select_option(label=other)
            with page.expect_navigation(timeout=60000):
                page.locator("#babyz-stock-switch").click()
            wait_house_ready(page)
            assert roster.input_value() != identity
        expect(page.locator("#babyz-stock-name")).to_have_value(name)
        expect(page.locator("#babyz-stock-appearance")).to_have_value("WGX")
        expect(page.locator("#baby-live")).to_have_attribute("data-seed", TWIN_CODE.split("-")[0])
        expect(page.locator("#babyz-storage")).to_have_attribute("data-initial-fatness", "37")
        assert page.locator("#babyz-storage").get_attribute("data-load-type") in ("1", "2", "3")
        assert page.locator("#baby-live").evaluate("data => JSON.parse(data.dataset.clothes).worn") == [
            "Yellow TShirt", "Diamond Shorts", "Yellow Socks"]


def check_bookshelf(page):
    """Take each side of two overlapping covers with the room clock paused after feeding."""
    shelf = page.locator("#nursery-bookshelf")
    # The covers overlap across x=215. The original slot on the left ends just before it.
    for x, kind in ((213, "toy-book"), (217, "shape-book")):
        point = shelf.evaluate("""(shelf, x) => {
          const p = new DOMPoint(x, 330).matrixTransform(shelf.getScreenCTM());
          return [p.x, p.y];
        }""", x)
        page.mouse.move(*point)
        page.mouse.down()
        held = shelf.evaluate("""shelf => {
          const id = shelf.closest(".scene").dataset.heldToy;
          return document.getElementById(id)?.dataset.toyKind;
        }""")
        assert held == kind, (x, point, held)
        cover = shelf.locator(f'[data-takes="{kind}"]')
        assert cover.get_attribute("display") == "none"
        page.mouse.up()
        # A gentle release returns the book. Its slot refills after fourteen updates.
        page.clock.run_for(420)
        assert cover.get_attribute("display") is None, kind


def check_nursery_bottle(page):
    """Offer the Nursery bottle to the baby on the floor. Leave the Kitchen's own bottle in place."""
    visit(page, "Nursery")
    bottle = page.locator("[data-nursery-bottle]").first
    kitchen = page.locator("#milk-bottle")
    before = kitchen.get_attribute("transform")
    care = page.locator("#baby-care")
    expect(care).to_be_attached()
    expect(page.locator("#baby-energy")).to_be_attached()
    pose = page.locator("#room-entry-pose")
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=2))
    # Goal 34 needs the whole baby 100 pixels inside the sides and bottom.
    # A fresh arrival can still be crossing that margin when the bottle appears.
    pose.evaluate('p => p.closest(".scene").scrollIntoView({block: "center"})')
    page.mouse.move(*pickup_point(page, pose))
    page.mouse.down()
    expect(pose).to_have_attribute("data-held", "true")
    target = floor_point(pose)
    page.mouse.move(target["x"], target["y"])
    page.mouse.up()
    expect(pose).to_have_attribute("href", "#landing-0")
    page.evaluate("""() => {
      window.floorGoals = [];
      // Offer milk to a receptive baby. An equally urgent request for attention can otherwise
      // occupy the entire visit. Draw 135 (35 percent) until the bottle wins the real search.
      const regular = Math.random;
      Math.random = () => 540 / 32768;
      document.addEventListener("babyz-resume-after-held", function notice({detail}) {
        floorGoals.push(detail.goal);
        if (detail.goal === "suckleSprite") {
          Math.random = regular;
          document.removeEventListener("babyz-resume-after-held", notice);
        }
      });
    }""")
    bottle.locator(":scope > rect").hover()
    page.mouse.down()
    expect(bottle).to_have_attribute("data-held", "true")
    care.evaluate("""output => {
      window.nurseryMeal = null;
      document.addEventListener("babyz-meal", event => {
        window.nurseryMeal = [Number(output.dataset.fullness), event.detail.flavor];
      }, {capture: true, once: true});
    }""")
    # Unlike the seated baby, a baby on the floor can walk towards the bottle.
    # Follow the drawn mouth until the first completed suckle action.
    held = bottle.element_handle()
    poses = set()
    for _ in range(240):
        frame, point = mouth_target(pose, held)
        poses.add(frame)
        if point:
            page.mouse.move(*point)
        page.clock.run_for(30)
        meal = page.evaluate("window.nurseryMeal")
        if meal:
            break
    else:
        raise AssertionError(f"No Nursery meal in {len(poses)} poses, last {frame} at {point}, "
                             f"hand {bottle.get_attribute('data-hand')}, goals {page.evaluate('floorGoals')}, "
                             f"transform {pose.get_attribute('transform')}")
    page.mouse.up()
    assert page.evaluate("floorGoals.at(-1)") == "suckleSprite"
    assert meal[1] == 5
    expect(care).to_have_attribute("data-fullness", str(meal[0] + 4))
    expect(kitchen).to_have_attribute("transform", before)
    stamp = care.get_attribute("data-last-meal-time")
    assert int(stamp) > 0
    check_bookshelf(page)
    page.clock.resume()
    page.reload(timeout=60000)
    start_babyz(page)
    expect(page.locator("#house-room")).to_have_text("Nursery")
    expect(care).to_have_attribute("data-last-meal-time", stamp)


def check_native_export(page):
    """Export the fed twin alone after travel and read the actual download as an original save."""
    name = baby_name("two")
    assert len(name.encode("cp1252")) == 12
    expect(page.locator("#babyz-stock-name")).to_have_value(name)
    voice = int(page.locator("#babyz-storage").get_attribute("data-load-type"))
    stamp = int(page.locator("#baby-care").get_attribute("data-last-meal-time"))
    worn = page.locator("#baby-live").evaluate("data => JSON.parse(data.dataset.clothes).worn")
    questions = []

    def accept(dialog):
        questions.append((dialog.type, dialog.message.lower()))
        dialog.accept()

    open_menu(page, "files")
    page.once("dialog", accept)
    with page.expect_download() as pending:
        page.locator("#babyz-export-baby").click()
    assert len(questions) == 1 and questions[0][0] == "confirm" and "experimental" in questions[0][1]
    file = pending.value
    assert file.suggested_filename == name + ".baby"
    save = file.path().read_bytes()
    assert "dependent.pod" not in save_layout(save)
    assert saved_baby_identity(save) == (name, voice)
    # The single baby's code keeps the form, seed and initial weight. Clothes are in the body.
    code = parse_adoption_code(save[0x330:0x430].partition(b"\0")[0].decode("ascii"))
    assert code == parse_adoption_code(TWIN_CODE)._replace(outfit=(), twins=False)
    assert read_care_fields(save).last_meal_time == stamp > 0
    body, (portrait,) = saved_body_and_portraits(save)
    assert sorted(saved_clothes(body, matching_saved_appearance(body))) == sorted(worn)
    width, height, pixels, _ = indexed_bitmap(portrait)
    assert (width, height) == (200, 150)
    assert pixels[0] == 177 and 244 in pixels and pixels[75 * width + 100] != 177


def download_twin(page):
    """Take the fed twin alone and decline a numbered copy in the same household."""
    roster = page.locator("#babyz-stock-list")
    name = baby_name("two")
    source, count = roster.input_value(), roster.locator("option").count()
    stamp = page.locator("#baby-care").get_attribute("data-last-meal-time")
    open_menu(page, "files")
    with page.expect_download() as pending:
        page.locator("#babyz-download-adoption").click()
    file = pending.value
    assert file.suggested_filename == "Babyz-" + name + ".babyz.json"
    data = file.path().read_bytes()
    assert 0 < len(data) <= 65536
    for private in (source, baby_name("first twin"), TWIN_CODE):
        assert private.encode() not in data
    upload = {"name": file.suggested_filename, "mimeType": "application/json", "buffer": data}
    questions = []

    def decline(dialog):
        questions.append(dialog.message)
        dialog.dismiss()

    # Stop the next tick from replacing the cancellation with a routine message about saved care.
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=1))
    page.once("dialog", decline)
    page.locator("#babyz-stock-file").set_input_files(upload)
    expect(page.locator("#babyz-storage-status")).to_contain_text("Import cancelled")
    assert name in questions[0] and name[:10] + " 2" in questions[0]
    expect(roster).to_have_value(source)
    expect(roster.locator("option")).to_have_count(count)
    page.clock.resume()
    return upload, source, stamp


def lift_toy(page, toy):
    toy.scroll_into_view_if_needed()
    # The baby can cross a toy between hit testing and the press. Hold the pose while aiming
    # and require a clear margin around the integer pointer coordinates delivered by Chromium.
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=1))
    start = toy.evaluate("""toy => {
      const rect = toy.getBoundingClientRect();
      const clear = (x,y) => toy.contains(document.elementFromPoint(x,y));
      for (let y = Math.ceil(rect.top) + 3; y < rect.bottom; y += 4) {
        for (let x = Math.ceil(rect.left) + 3; x < rect.right; x += 4) {
          if (clear(x,y) && clear(x-2,y) && clear(x+2,y) && clear(x,y-2) && clear(x,y+2)) {
            return [x,y];
          }
        }
      }
      throw new Error("No reachable surface on " + toy.id);
    }""")
    page.mouse.move(*start)
    page.mouse.down()
    expect(toy).to_have_attribute("aria-pressed", "true")


def move_ball(page, *, stow):
    """The same Playroom ball goes into the backup's chest and falls in the receiving house."""
    visit(page, "Playroom")
    chest = page.locator("#babyz-chest")
    if stow:
        lid = chest.locator('[data-chest="Frog"]')
        lid.press("Enter")
        expect(lid).to_have_attribute("aria-expanded", "true")
    ball = page.locator("#playroom-star-ball")
    lift_toy(page, ball)
    # A grab uses the ball's second grip even over a toy's own pointer cursor.
    assert ball.evaluate("""toy => {
      const hands = JSON.parse(document.getElementById("babyz-toy-hands").textContent);
      return toy.closest(".scene").dataset.toyHand === "5" &&
             getComputedStyle(toy).cursor.includes(new URL(hands.frames[1000].src, document.baseURI).href);
    }""")
    target = chest.evaluate("""(view, stow) => {
      const [l,t,r,b] = view.dataset.drawRect.split(",").map(Number);
      // A gentle release over the closet puts the ball away. Drop it above open floor.
      const closet = document.getElementById("playroom-closet");
      const [left,,right] = closet.dataset.drop.split(",").map(Number);
      const {width} = closet.viewBox.baseVal;
      const x = left > width - right ? left / 2 : (width + right) / 2;
      const point = stow ? new DOMPoint((l+r)/2, (t+b)/2) : new DOMPoint(x, 35);
      const p = point.matrixTransform(view.getScreenCTM());
      return [p.x, p.y];
    }""", stow)
    ball.evaluate("""toy => {
      window.releaseTrace = [];
      for (const type of ["pointermove", "pointerup"]) {
        toy.addEventListener(type, e => releaseTrace.push([type, e.timeStamp, e.clientX, e.clientY]));
      }
      toy.addEventListener("babyz-chest-drop", e => releaseTrace.push(["drop", e.detail.point]));
    }""")
    page.mouse.move(*target)
    # Hold steady for a full motion sample on both the room timer and Chromium's pointer timestamps.
    page.clock.run_for(100)
    page.wait_for_timeout(65)
    page.mouse.up()
    if stow:
        assert ball.get_attribute("data-chest-slot") in list("012345"), (
            target, chest.get_attribute("data-draw-rect"), page.evaluate("releaseTrace.slice(-6)"))
        page.clock.resume()
        visit(page, "Nursery")
    else:
        page.clock.run_for(90)
        assert ball.get_attribute("data-moving") == "" and int(ball.get_attribute("data-fall") or 0) > 0, (
            target, page.evaluate("releaseTrace.slice(-6)"),
            ball.evaluate("""toy => [toy.getAttribute("transform"), toy.getAttribute("display"),
              toy.dataset.fall, toy.dataset.moving, document.getElementById("playroom-closet").dataset.drop,
              toy.closest(".scene").querySelector("[data-room-floors]")?.dataset.roomLedges]"""))
        # Keep the ball in the air until Restore closes the old page.


def check_framed_photo(page):
    """Hang a camera copy on the free part of the Nursery wall, then reload it from the gallery."""
    expect(page.locator("#room-entry-pose")).to_be_visible()
    page.locator("#house-camera-button").press("Enter")
    page.locator("#babyz-camera").get_by_role("button", name="Put in new picture frame").click()
    frame = page.locator("#nursery-camera-frame-closet-1")
    inset = frame.locator("image[data-framed-photo]")
    expect(inset).to_have_attribute("href", re.compile("^blob:"), timeout=15000)
    expect(frame.locator('[data-toy-frame="RestingA"]')).to_be_visible()
    lift_toy(page, frame)
    wall = frame.evaluate("""toy => {
      const goal = new DOMPoint(840, 32).matrixTransform(toy.ownerSVGElement.getScreenCTM());
      return [goal.x, goal.y];
    }""")
    page.clock.resume()
    page.mouse.move(*wall)
    page.wait_for_timeout(150)  # Hold for two 14 Hz motion updates so the release is gentle.
    page.mouse.up()
    hanging = frame.locator('[data-toy-frame="HangingA"]')
    expect(hanging).to_be_visible()
    place = frame.get_attribute("transform")
    page.reload(timeout=60000)
    start_babyz(page)
    expect(hanging).to_be_visible()
    expect(frame).to_have_attribute("transform", place)
    expect(inset).to_have_attribute("href", re.compile("^blob:"), timeout=15000)
    expect(inset).to_be_visible()


def check_gallery_restore(browser, house, archive):
    """A second household already has different pictures under the camera's first two names."""
    def photos(backup):
        with ZipFile(BytesIO(backup["buffer"])) as zipped:
            return {name: zipped.read(name) for name in zipped.namelist() if name.startswith("Babyz/Photos/")}

    incoming = photos(archive)
    assert len(incoming) == 2, list(incoming)
    page = browser.new_page(accept_downloads=True, viewport={"width": 1280, "height": 1080})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.clock.install()
        page.goto(house, timeout=60000)
        start_babyz(page)
        others = {"petz-port.language": "en", "petz-native.application.v1:registry": "{}", "oddballz.sound-output": "{}"}
        page.evaluate("data => Object.assign(localStorage, data)", others)
        for room in ("Playroom", "Family Room"):
            if room != "Playroom":
                visit(page, room)
            expect(page.locator("#room-entry-pose")).to_be_visible()
            page.locator("#house-camera-button").press("Enter")
            camera = page.locator("#babyz-camera")
            camera.get_by_role("button", name="Save", exact=True).click()
            expect(camera).to_be_hidden()
        existing = photos(back_up(page))
        assert existing.keys() == incoming.keys() and all(existing[key] != incoming[key] for key in existing)
        move_ball(page, stow=False)
        restore(page, archive)
        page.clock.resume()
        expect(page.locator("#house-room")).to_have_text("Nursery")
        ball = page.locator("#playroom-star-ball")
        expect(ball).to_have_attribute("data-chest-slot", re.compile("[0-5]"))
        expect(ball).to_be_hidden()
        expect(page.locator("#babyz-chest [data-slot]")).to_be_visible()
        expect(page.locator("#babyz-stock-name")).to_have_value(baby_name("two"))
        frame = page.locator("#nursery-camera-frame-closet-1")
        expect(frame.locator('[data-toy-frame="HangingA"]')).to_be_visible()
        expect(frame.locator("image[data-framed-photo]")).to_have_attribute("href", re.compile("^blob:"), timeout=15000)
        combined = photos(back_up(page))
        assert len(combined) == 4 and existing.items() <= combined.items()
        assert sorted(data for name, data in combined.items() if name not in existing) == sorted(incoming.values())

        # Two host records can share a session. The first replaces the prepared pillow
        # and the second must come back as a movable copy in the same room.
        pillows = b"".join(saved(r"\Resource\Toyz\White Pillow.toy", "White Pillow", 1, (x, 610, x + 119, 648))
                           for x in (71, 419))
        questions = []

        def accept_room(dialog):
            questions.append(dialog.message)
            dialog.accept()

        # Restore checks every room's toy records during the file read. Keep the
        # Nursery still until the Attic has reopened and both pillows are measured.
        now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
        page.clock.pause_at(now + timedelta(seconds=1))
        page.once("dialog", accept_room)
        restore(page, {"name": "Host Attic's AlpoInfo.lkv", "mimeType": "application/octet-stream", "buffer": pillows})
        assert len(questions) == 1 and "2 toys in the Attic" in questions[0], questions
        expect(page.locator("#babyz-stock-name")).to_have_value(baby_name("two"))
        expect(ball).to_have_attribute("data-chest-slot", re.compile("[0-5]"))
        # Go To enters at once, while the house map counts two updates before travel.
        page.locator('button[popovertarget="house-goto"]').press("Enter")
        page.locator('[data-go-to="Attic"]').press("Enter")
        expect(page.locator("#house-room")).to_have_text("Attic")
        expect(page.locator('section.house-room[data-room="Attic"]')).to_be_visible()
        for suffix, x in (("", 71), ("-closet-1", 419)):
            frame = page.locator(f"#attic-white-pillow{suffix} [data-toy-rest]")
            expect(frame).to_be_visible()
            rect = frame.evaluate("""frame => {
              const box = frame.getBoundingClientRect(), inverse = frame.ownerSVGElement.getScreenCTM().inverse();
              const start = new DOMPoint(box.left, box.top).matrixTransform(inverse);
              const end = new DOMPoint(box.right, box.bottom).matrixTransform(inverse);
              return [start.x, start.y, end.x, end.y];
            }""")
            expected = (x, 610, x + 119, 648)
            assert all(abs(a - b) < 1 for a, b in zip(rect, expected, strict=True)), (rect, expected)
        page.clock.resume()
        assert page.evaluate("keys => keys.map(key => localStorage.getItem(key))", list(others)) == list(others.values())
        assert not errors, errors
    finally:
        page.close()


def check_bathtub(page):
    """Drag the real Back frame and measure the visible slosh through its SVG use."""
    tub = page.locator("#bathtub")
    lift_toy(page, tub)
    target = tub.evaluate("""node => {
      const p = new DOMPoint(720, 300).matrixTransform(node.ownerSVGElement.getScreenCTM());
      return [p.x, p.y];
    }""")
    page.mouse.move(*target)
    # Trigger the tub's own bubble event instead of waiting for a random splash.
    tub.evaluate("""node => {
      const scene = node.closest(".scene");
      const detail = {scene, clock: window, layer: scene.querySelector("[data-bubble-layer]"),
        rect: scene.dataset.bathtubRect.split(",").map(Number), draw: () => 0, hidden: () => false};
      document.dispatchEvent(new CustomEvent("babyz-bubble-tub", {detail}));
    }""")
    page.clock.run_for(90)
    bubbles = tub.evaluate("""node => {
      const scene = node.closest(".scene"), mirror = scene.querySelector("#mirror-image");
      return [...scene.querySelectorAll(":scope > svg.toy-bubbles > [data-bubble]")].map(bubble => {
        const view = bubble.ownerSVGElement;
        const reflected = [...mirror.children].some(use => use.getAttribute("href") === "#" + view.id);
        return [view.id, +view.style.zIndex, reflected, bubble.getBoundingClientRect().width];
      });
    }""")
    assert any(name and depth > 0 and reflected and width > 0 for name, depth, reflected, width in bubbles), bubbles
    assert len({row[0] for row in bubbles}) == len(bubbles)
    offsets = tub.evaluate("""node => {
      const scene = node.closest(".scene"), inverse = node.ownerSVGElement.getScreenCTM().inverse();
      const [l,t,r,b] = scene.dataset.bathtubRect.split(",").map(Number);
      const [sx,sy] = scene.dataset.bathtub.split(",").map(Number);
      const back = node.getBoundingClientRect();
      const water = scene.querySelector("#bathtub-rim").getBoundingClientRect();
      const room = (x,y) => new DOMPoint(x,y).matrixTransform(inverse);
      const start = room(back.left,back.top), end = room(back.right,back.bottom);
      const rim = room(water.left,water.bottom);
      return [start.x-l, start.y-t, end.x-r, end.y-b, rim.x-l, rim.y-b, sx-l-119, sy-t-65, l-600, t-245];
    }""")
    assert all(abs(delta) < 1 for delta in offsets[:8]) and all(abs(delta) < 3 for delta in offsets[8:]), offsets
    # Leave the hand free and the usual house clock running for the next room.
    page.wait_for_timeout(65)
    page.mouse.up()
    expect(tub).to_have_attribute("aria-pressed", "false")
    page.clock.resume()


def move_playing_turntable(page):
    """Carry the player by its exposed corner. The spinning disc stays on it."""
    player = page.locator("[data-record-player]")
    grip, above = player.evaluate("""node => {
      const [l, t, r, b] = node.dataset.drawRect.split(",").map(Number);
      const svg = node.ownerSVGElement, {width, height} = svg.viewBox.baseVal;
      const point = (x, y) => {
        const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
        return [p.x, p.y];
      };
      return [point(l + 20, b - 12), point((l+r)/2 > width/2 ? width/4 : 3*width/4, height/3)];
    }""")
    page.mouse.move(*grip)
    page.mouse.down()
    expect(player).to_have_attribute("data-held", "true")
    page.mouse.move(*above)
    # Measure the actual SVG layers in room coordinates. A different frame can change the needle's width.
    offsets = player.evaluate("""node => {
      const svg = node.ownerSVGElement, inverse = svg.getScreenCTM().inverse();
      const [l, t, r, b] = node.dataset.drawRect.split(",").map(Number);
      const offset = (x, y) => {
        const p = new DOMPoint(x, y).matrixTransform(inverse);
        return [p.x - Math.trunc((l+r)/2), p.y - Math.trunc((t+b)/2)];
      };
      const disc = svg.querySelector('[data-record]:not([display="none"])').getBoundingClientRect();
      const arm = svg.querySelector("[data-needle]").getBoundingClientRect();
      return [...offset(disc.x + disc.width/2, disc.y + disc.height/2), ...offset(arm.right, arm.top)];
    }""")
    assert all(abs(a - b) < 1 for a, b in zip(offsets, [-25, -17, 54, -35], strict=True)), offsets
    page.wait_for_timeout(65)
    page.mouse.up()
    expect(player).not_to_have_attribute("data-held", "true")
    assert page.evaluate("!window.recordMusic.paused"), "Moving the record player interrupted its song"


def wait_for_song(page, url, warnings):
    try:
        page.wait_for_function("() => window.recordMusic?.currentTime > 0.1 && !window.recordMusic.paused", timeout=8000)
    except PlaywrightTimeoutError as error:
        state = page.evaluate("""() => {
          const a = window.recordMusic;
          return a ? {src: a.src, ready: a.readyState, network: a.networkState, paused: a.paused,
                      time: a.currentTime, error: a.error?.message} : "no music requested";
        }""")
        raise RuntimeError(f"Record {url} failed to play: {state}. Playback warnings: {warnings}") from error


def check_records(page):
    visit(page, "Family Room")
    expect(page.locator("#room-entry-pose")).to_be_visible()
    cabinet = page.locator("#family-room-records")
    slots = cabinet.locator('[data-slot]:not([display="none"])')
    expect(slots).to_have_count(15)
    urls = cabinet.locator("[data-record]").evaluate_all("rows => rows.map(row => row.dataset.audio)")
    assert len(urls) == len(set(urls)) == 15 and all(
        url and url.startswith("./assets/") and url.endswith(".flac") for url in urls
    ), f"Unexpected record files: {urls}"

    warnings = []
    page.on("console", lambda message: warnings.append(message.text) if "Family Room song:" in message.text else None)
    # Aim the centre of the grabbed frame at the player. The pointer holds the record at its hold magic.
    slot, player = cabinet.evaluate("""svg => {
      svg.scrollIntoView({block: "center"});
      const data = JSON.parse(document.getElementById("family-room-record-data").textContent);
      const center = ([l,t,r,b], dx = 0, dy = 0) => {
        const point = new DOMPoint((l+r)/2 + dx, (t+b)/2 + dy).matrixTransform(svg.getScreenCTM());
        return [point.x, point.y];
      };
      const [x,y,w,h] = data.rects[data.groups.grabbed[0]];
      const [hx,hy] = data.holdMagic;
      document.addEventListener("babyz-audio", ({detail}) => {
        if (detail.group === "music") window.recordMusic = detail.audio;
      });
      window.recordGoals = [];
      document.addEventListener("babyz-resume-after-held", ({detail}) => recordGoals.push(detail.goal));
      svg.closest(".scene").addEventListener("babyz-event-to-all", ({detail}) => {
        if (detail.event !== 17) return;
        window.recordStart = detail.sprite.type;
        // Choose reaction 27 over playing with a toy in this event's weighted search.
        // Leave the entry, music and subsequent behavior on the game's own random stream.
        const draw = Math.random;
        Math.random = () => 400 / 32768;
        window.addEventListener("babyz-event-to-all", () => { Math.random = draw; }, {once: true});
        recordGoals.length = 0;
      });
      return [center(data.slots[0]), center(data.player, hx-x-w/2, hy-y-h/2)];
    }""")
    page.mouse.move(*slot)
    page.mouse.down()
    held = page.locator('[data-record-layer] [data-record][data-held="true"]')
    expect(held).to_have_count(1)
    url = held.get_attribute("data-audio")
    page.mouse.move(*player)
    page.wait_for_timeout(65)  # Release gently after a full 30 ms hand update.
    page.mouse.up()
    wait_for_song(page, url, warnings)
    assert page.evaluate("""url => {
      const a = window.recordMusic;
      return window.recordStart === 47 && a.currentSrc === new URL(url, document.baseURI).href &&
             !a.paused && !a.muted && a.volume > 0;
    }""", url), f"The player did not start the selected record {url} with sound"

    try:
        page.wait_for_function("() => recordGoals.includes('reactToMusic')", timeout=5000)
    except PlaywrightTimeoutError as error:
        pose = page.locator("#room-entry-pose")
        raise AssertionError(f"Playing the record did not start the baby's reaction. "
                             f"Goals {page.evaluate('recordGoals.slice(0,8)')}, "
                             f"pose {pose.get_attribute('href')} at {pose.get_attribute('transform')}") from error

    move_playing_turntable(page)
    visit(page, "Playroom")
    assert page.evaluate("window.recordMusic.paused"), "A record kept playing after leaving the Family Room"
    visit(page, "Family Room")
    assert page.evaluate("window.recordMusic.paused"), "A record restarted on its own"
    page.reload(timeout=60000)
    start_babyz(page)
    expect(page.locator("#house-room")).to_have_text("Family Room")
    record = page.locator('[data-record-layer] [data-record]:not([display="none"])')
    expect(record).to_have_attribute("data-audio", url)
    expect(slots).to_have_count(14)
    slot = cabinet.evaluate("""svg => {
      document.addEventListener("babyz-audio", ({detail}) => {
        if (detail.group === "music") window.recordMusic = detail.audio;
      });
      svg.scrollIntoView({block: "center"});
      const data = JSON.parse(document.getElementById("family-room-record-data").textContent);
      const [l,t,r,b] = data.slots[0];
      const point = new DOMPoint((l+r)/2, (t+b)/2).matrixTransform(svg.getScreenCTM());
      return [point.x, point.y];
    }""")
    # The baby can walk in front of the disc between measuring it and pressing it.
    # Keep one room frame for both operations. The audio clock runs independently.
    def press_disc(*, replay):
        now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
        page.clock.pause_at(now + timedelta(seconds=1))
        try:
            for _ in range(100):
                point = record.evaluate("""disc => {
                  const layer = disc.ownerSVGElement, box = disc.getBoundingClientRect();
                  const [l,t,r,b] = layer.querySelector("[data-record-player]").dataset.drawRect.split(",").map(Number);
                  const pose = document.getElementById("room-entry-pose");
                  const front = pose && pose.getAttribute("display") !== "none" &&
                                Number(pose.ownerSVGElement.style.zIndex) >= Number(layer.style.zIndex);
                  const frame = front && document.getElementById(pose.getAttribute("href").slice(1));
                  const balls = JSON.parse(frame?.dataset?.hitBalls || "[]");
                  for (const dx of [0.5, 0.75, 0.25]) for (const dy of [0.5, 0.75]) {
                    const x = Math.round(box.x + box.width * dx), y = Math.round(box.y + box.height * dy);
                    if (document.elementFromPoint(x, y)?.closest("[data-record-layer]") !== layer) continue;
                    const screen = new DOMPoint(x, y), room = screen.matrixTransform(layer.getScreenCTM().inverse());
                    if (room.x < l || room.x >= r || room.y < t || room.y >= b) continue;
                    if (balls.length) {
                      const p = screen.matrixTransform(pose.getScreenCTM().inverse());
                      if (balls.some(([,bx,by,r]) => Math.abs(bx-p.x) <= r+2 && Math.abs(by-p.y) <= r+2)) continue;
                    }
                    return [x, y];
                  }
                }""")
                if point:
                    page.mouse.move(*point)
                    if replay:
                        page.mouse.click(*point, button="right")
                        assert page.evaluate("Boolean(window.recordMusic)"), f"No song requested on replay at {point}"
                    else:
                        page.mouse.down()
                    return
                page.clock.run_for(120)
            raise AssertionError("No clear point on the mounted disc after 12 seconds of play")
        finally:
            page.clock.resume()

    press_disc(replay=True)
    wait_for_song(page, url, warnings)

    # Lift the spinning record and put it back into the cabinet.
    press_disc(replay=False)
    expect(held).to_have_attribute("data-audio", url)
    assert page.evaluate("window.recordMusic.paused"), f"Record {url} continued playing after pickup"
    page.mouse.move(*slot)
    page.wait_for_timeout(65)
    page.mouse.up()
    expect(slots).to_have_count(15)
    check_imported_record(page, slots)


def check_imported_record(page, slots):
    """Play a new record without reloading, then delete it while mounted."""
    original = slots.locator("title").all_text_contents()
    manager = page.get_by_role("dialog", name="File Manager")

    def open_records():
        open_menu(page, "files")
        page.locator("#babyz-local-files-open").click()
        expect(page.locator("#house-files")).to_be_hidden()
        manager.locator('[data-local-files-folder="records"]').click()

    # One quarter note at 96 ticks per beat, half a second at the default tempo.
    track = bytes([0, 0x90, 60, 96, 96, 0x80, 60, 0, 0, 0xff, 0x2f, 0])
    midi = struct.pack(">4sIHHH4sI", b"MThd", 6, 0, 1, 96, b"MTrk", len(track)) + track
    name = "One Note.mid"
    open_records()
    with page.expect_file_chooser() as chooser:
        manager.locator("[data-file-upload]").click()
    chooser.value.set_files({"name": name, "mimeType": "audio/midi", "buffer": midi})
    row = manager.locator("[data-local-files-row]").filter(has_text=name)
    expect(row).to_be_visible()
    manager.press("Escape")
    expect(manager).to_be_hidden()
    expect(slots).to_have_count(16)
    slot = slots.filter(has_text=f'Song: "{Path(name).stem}"')
    start, target = slot.evaluate("""node => {
      const cabinet = node.ownerSVGElement, player = document.getElementById("record-player");
      cabinet.scrollIntoView({block: "center"});
      const data = JSON.parse(document.getElementById("family-room-record-data").textContent);
      const center = (svg, [l,t,r,b], dx = 0, dy = 0) => {
        const p = new DOMPoint((l+r)/2 + dx, (t+b)/2 + dy).matrixTransform(svg.getScreenCTM());
        return [p.x, p.y];
      };
      window.midiEvents = [];
      document.addEventListener("babyz-audio", function listen({detail: {audio, group}}) {
        if (group !== "music") return;
        document.removeEventListener("babyz-audio", listen);
        for (const type of ["play", "ended", "error", "pause"]) {
          audio.addEventListener(type, () => midiEvents.push(audio.muted ? "muted" : type));
        }
      });
      const [x,y,w,h] = data.rects[data.groups.grabbed[0]], [hx,hy] = data.holdMagic;
      const rect = player.dataset.drawRect.split(",").map(Number);
      return [center(cabinet, data.slots[node.dataset.slot]), center(player.ownerSVGElement, rect, hx-x-w/2, hy-y-h/2)];
    }""")
    page.mouse.move(*start)
    page.mouse.down()
    custom = page.locator("[data-record-layer] [data-record]:not([data-audio])")
    expect(custom).to_have_attribute("data-held", "true")
    page.mouse.move(*target)
    page.wait_for_timeout(65)
    page.mouse.up()
    page.wait_for_function("() => midiEvents.some(event => event !== 'play')", timeout=8000)
    assert page.evaluate("midiEvents") == ["play", "ended"]
    expect(custom).to_be_visible()
    open_records()
    row.click()
    manager.get_by_role("button", name="Delete", exact=True).click()
    question = manager.locator("[data-local-files-confirm]")
    expect(question).to_contain_text(name)
    question.get_by_role("button", name="Delete", exact=True).click()
    expect(row).to_have_count(0)
    manager.press("Escape")
    expect(manager).to_be_hidden()
    expect(custom).to_have_count(0)
    expect(slots).to_have_count(15)
    assert slots.locator("title").all_text_contents() == original


def check_spoon_travel(page):
    """The open Frog can carry a Spoon alongside the ball stored before the backup."""
    visit(page, "Kitchen")
    closet = page.locator("#kitchen-closet")
    start = closet.evaluate("""view => {
      view.scrollIntoView({block: "center"});
      const item = view.querySelector('[data-closet-item="spoon"][data-entry="0"]');
      const slot = view.dataset.slots.split(";")[item.dataset.slot];
      const [l,t,r,b] = slot.split(",").map(Number);
      const p = new DOMPoint((l+r)/2, (t+b)/2).matrixTransform(view.getScreenCTM());
      return [p.x, p.y];
    }""")
    if closet.get_attribute("data-open") != "true":
        page.mouse.click(*start)
    expect(closet).to_have_attribute("data-open", "true")
    page.mouse.move(*start)
    page.mouse.down()
    spoon = page.locator("#spoon")
    expect(spoon).to_have_attribute("data-held", "true")
    chest = page.locator("#babyz-chest")
    page.mouse.move(*chest.evaluate("""view => {
      const [l,t,r,b] = view.dataset.drawRect.split(",").map(Number);
      const p = new DOMPoint((l+r)/2, (t+b)/2).matrixTransform(view.getScreenCTM());
      return [p.x, p.y];
    }"""))
    page.wait_for_timeout(65)
    page.mouse.up()
    expect(spoon).to_have_attribute("data-chest-slot", re.compile("[0-5]"))
    slot = spoon.get_attribute("data-chest-slot")
    visit(page, "Nursery")
    picture = chest.locator(f'[data-chest="Frog"] [data-slot="{slot}"] image')
    expect(picture).to_be_visible()
    picture.hover()
    page.mouse.down()
    expect(page.locator('.scene[data-room="Nursery"] #spoon')).to_have_attribute("data-held", "true")
    floor = floor_point(page.locator("#room-entry-pose"))
    page.mouse.move(floor["x"], floor["y"])
    page.mouse.up()
    expect(picture).to_have_count(0)
    expect(spoon).to_be_visible()
    expect(page.locator("#playroom-star-ball")).to_have_attribute("data-chest-slot", re.compile("[0-5]"))


def playroom_item(page, kind, tap):
    closet = page.locator("#playroom-closet")
    closet.evaluate('view => view.scrollIntoView({block: "center"})')
    for _ in range(int(closet.get_attribute("data-limit"))):
        found, x, y = closet.evaluate("""(view, kind) => {
          const item = view.querySelector(`[data-takes="${kind}"]:not([display="none"])`);
          const box = item ? view.dataset.slots.split(";")[item.dataset.slot] :
            view.querySelector('[data-closet-button="down"]').dataset.hit;
          const [l,t,r,b] = box.split(",").map(Number);
          const p = new DOMPoint((l+r)/2, (t+b)/2).matrixTransform(view.getScreenCTM());
          return [!!item, p.x, p.y];
        }""", kind)
        if found:
            return x, y
        tap(x, y)
    raise AssertionError(f"{kind} missing from the Playroom closet")


def check_block_bucket(page):
    """Let the generated twin take a block without asking the player for one."""
    # At stage seven the grasp no longer depends on a fumble draw. Reopen the
    # same baby so the pose and care code both see the stored skill.
    page.evaluate("""document.dispatchEvent(new CustomEvent("babyz-development", {
      detail: {stages: [1, 0, 0, 7], minutes: 0, days: 0}
    }))""")
    page.reload(timeout=60000)
    start_babyz(page)
    expect(page.locator("#babyz-storage")).to_have_attribute("data-development", "1,0,0,7")
    visit(page, "Playroom")
    pose = page.locator("#room-entry-pose")
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=1))
    x, y = playroom_item(page, "block-bucket", page.mouse.click)
    page.mouse.move(x, y)
    page.mouse.down()
    bucket = page.locator("#playroom-block-bucket-closet-1")
    expect(bucket).to_have_attribute("aria-pressed", "true")
    target = floor_point(pose)
    page.mouse.move(target["x"], target["y"])
    page.clock.run_for(120)
    # A gentle release also needs a stationary sample from Chromium's pointer clock.
    page.wait_for_timeout(65)
    page.mouse.up()
    page.clock.run_for(1800)
    expect(bucket).to_be_visible()
    page.mouse.move(*pickup_point(page, pose))
    page.mouse.down()
    expect(pose).to_have_attribute("data-held", "true")
    # The landing check uses the baby's drawing center, not the cursor.
    aim = bucket.evaluate("""toy => {
      const frame = toy.querySelector('[data-toy-frame]:not([display="none"])');
      const pose = document.getElementById("room-entry-pose");
      const held = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
      const [hx, hy] = held.holdCenter.split(",").map(Number);
      const balls = JSON.parse(held.hitBalls);
      const center = i => (Math.min(...balls.map(b => b[i]-b[3])) + Math.max(...balls.map(b => b[i]+b[3]))) / 2;
      const box = frame.getBBox();
      const p = new DOMPoint(box.x + box.width/2 + hx - center(1), box.y + box.height/2 - 120 + hy - center(2))
        .matrixTransform(toy.getScreenCTM());
      window.blockGoals = [];
      document.addEventListener("babyz-resume-after-held", e => blockGoals.push(e.detail.goal));
      return [p.x, p.y];
    }""")
    page.mouse.move(*aim)
    page.mouse.up()
    expect(pose).to_have_attribute("href", "#landing-0")
    block = page.locator('[data-toy-kind="block"][data-baby-holder]')
    for _ in range(40):
        page.clock.run_for(300)
        if block.count():
            break
    assert "playBlocks" in page.evaluate("blockGoals"), page.evaluate("blockGoals")
    assert block.count() == 1, (pose.get_attribute("href"), bucket.get_attribute("transform"))
    expect(block).to_have_attribute("id", re.compile(r"playroom-block-.*-closet-1"))
    page.clock.resume()


def check_car_touch(page, cdp, pose):
    """Take a car from the closet and check the steering strip on a phone."""
    controls = page.locator("#house-car-controls")
    expect(controls).to_be_hidden()
    x, y = playroom_item(page, "toy-car", page.touchscreen.tap)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    car = page.locator("#playroom-toy-car-closet-1")
    expect(car).to_have_attribute("aria-pressed", "true")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [floor_point(pose)]})
    page.clock.run_for(120)
    page.wait_for_timeout(65)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.clock.run_for(750)
    expect(car).to_be_visible()
    expect(controls).to_be_visible()
    page.set_viewport_size({"width": 844, "height": 390})
    page.clock.run_for(90)
    expect(controls).to_be_in_viewport(ratio=0.99)
    expect(page.locator(".room-viewport:visible")).to_be_in_viewport(ratio=0.99)
    drive = controls.get_by_role("button", name="Drive forward")
    box = drive.bounding_box()
    point = {"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2}
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
    expect(drive).to_have_attribute("aria-pressed", "true")
    before = car.get_attribute("transform")
    page.clock.run_for(1200)
    expect(car).not_to_have_attribute("transform", before)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchCancel", "touchPoints": []})
    expect(drive).to_have_attribute("aria-pressed", "false")
    page.set_viewport_size({"width": 390, "height": 844})


def check_touch(browser, house, adoption):
    """Pick up the house baby on a phone, drag to clear floor and watch play resume."""
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install()
    page.goto(urljoin(house, "/games/"))
    # Keep the house at entry through the viewport and menu checks. Otherwise
    # their wall time lets a baby crawl behind a toy before the first touch.
    now = datetime.fromtimestamp(page.evaluate("Date.now()") / 1000, timezone.utc)
    page.clock.pause_at(now + timedelta(seconds=1))
    with page.expect_navigation(url=house, timeout=60000):
        page.locator('a[data-game="babyz"]').tap()
    start_babyz(page, touch=True)
    expect(page.locator("#house-room")).to_have_text("Playroom")
    check_menu_bar(page)
    scene = page.locator('.scene[data-room="Playroom"]')
    initial = scene.bounding_box()
    cdp = page.context.new_cdp_session(page)
    view = page.locator(".room-viewport:visible")

    def pan_room(room):
        open_menu(page, "settings")
        page.locator("#house-original").tap()
        native_width = int(page.locator("#house-controls").get_attribute("data-size").split(",")[0])
        assert room.bounding_box()["width"] == native_width
        left = view.evaluate("node => node.scrollLeft")
        assert left > 0
        page.locator("#house-pan").tap()
        expect(room).to_have_js_property("inert", True)
        expect(view).to_have_css("touch-action", "none")
        point = view.bounding_box()
        top = page.evaluate("visualViewport.pageTop")
        start = {"x": point["x"] + 100, "y": point["y"] + 100}
        end = {"x": start["x"] + 100, "y": start["y"]}
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [start]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [end]})
        expect(view).not_to_have_js_property("scrollLeft", left)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        assert view.evaluate("node => node.scrollLeft") < left
        assert page.evaluate("visualViewport.pageTop") == top

    pan_room(scene)
    page.locator("#house-fit").tap()
    expect(scene).to_have_js_property("inert", False)
    assert scene.bounding_box() == initial
    # The independent household already uses the incoming twin's name.
    name_baby(page, "two")
    pose = page.locator("#room-entry-pose")
    scene.evaluate('room => room.scrollIntoView({block: "center"})')
    expect(scene).to_have_css("touch-action", "none")
    point = pickup_point(page, pose, touch=True)
    right_tap = page.locator("#house-right-tap")
    right_tap.tap()
    expect(right_tap).to_have_attribute("aria-pressed", "true")
    pose.evaluate("""pose => {
      window.touches = [];
      document.addEventListener("pointerdown", e => {
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(pose.getScreenCTM().inverse());
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        window.pickup = {target: e.target.id || e.target.localName, toy: e.target.closest(".movable-toy")?.id,
          control: e.target.closest("#babyz-chest,#house-controls,.diaper-genie")?.id,
          direct: hit?.id || hit?.localName, pointer: e.pointerType,
          client: [e.clientX, e.clientY], local: [p.x, p.y], frame: pose.getAttribute("href")};
      }, {capture: true, once: true});
      for (const type of ["pointerdown", "pointerup", "pointercancel"]) {
        document.addEventListener(type, e => {
          if (e.isTrusted && e.pointerType === "touch") touches.push([type, e.pointerId]);
        }, true);
      }
    }""")
    top = page.evaluate("visualViewport.pageTop")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": point[0], "y": point[1]}]})
    try:
        expect(pose).to_have_attribute("data-held", "true")
    except AssertionError as error:
        raise AssertionError(("Phone pickup", point, page.evaluate("window.pickup"), errors)) from error
    expect(right_tap).to_have_attribute("aria-pressed", "false")
    # Aim between the instruments so the baby lands on the floor.
    target = floor_point(pose)
    lifted = pose.get_attribute("transform")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [target]})
    # Pickup already set data-held. Wait for Chromium to deliver the move before measuring the grip.
    expect(pose).not_to_have_attribute("transform", lifted)
    expect(pose).to_have_attribute("data-held", "true")
    offset = pose.evaluate("""(pose, touch) => {
      const frame = document.getElementById(pose.getAttribute("href").slice(1));
      const [x, y] = frame.dataset.holdCenter.split(",").map(Number);
      const p = new DOMPoint(x, y).matrixTransform(pose.getScreenCTM());
      return Math.hypot(p.x - touch.x, p.y - touch.y);
    }""", target)
    assert offset < 2, (point, target, offset)
    # The room and the hands move in the same SVG coordinates, including after a phone resize.
    hands = scene.locator("image[data-pickup-hand]")
    expect(hands).to_have_count(2)
    assert hands.evaluate_all("""pair => pair.every(hand => {
      const box = hand.getBoundingClientRect();
      return hand.href.baseVal.startsWith("./assets/") && box.width > 0 && box.height > 0 &&
        getComputedStyle(hand).pointerEvents === "none";
    })""")
    # Use the actual camera hit area with a second finger. Releasing both
    # fingers must still land the baby and leave one photo for review.
    shutter = page.locator("#house-camera-button").bounding_box()
    second = {"x": shutter["x"] + shutter["width"] / 2, "y": shutter["y"] + shutter["height"] / 2, "id": 1}
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [dict(target, id=0), second]})
    expect(pose).to_have_attribute("data-held", "true")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    expect(pose).not_to_have_attribute("data-held", "true")
    assert page.evaluate("visualViewport.pageTop") == top
    trace = page.evaluate("touches")
    assert [kind for kind, _ in trace] == ["pointerdown", "pointerdown", "pointerup", "pointerup"], trace
    fingers = {pointer for _, pointer in trace[:2]}
    assert len(fingers) == 2 and fingers == {pointer for _, pointer in trace[2:]}, trace
    camera = page.locator("#babyz-camera")
    expect(camera).to_be_visible()
    camera.get_by_role("button", name="Cancel").tap()
    expect(camera).to_be_hidden()
    expect(pose).to_have_attribute("href", "#landing-0")
    frames = set()
    for _ in range(150):
        page.clock.run_for(60)
        frame = pose.get_attribute("href")
        if frame and not frame.startswith(("#landing-", "#held-")) and pose.get_attribute("display") != "none":
            frames.add(frame)
            if len(frames) > 1:
                break
    assert len(frames) > 1 and not errors, (frames, frame, errors)
    page.clock.run_for(450)
    expect(hands).to_have_count(0)
    check_teaching(page)
    check_car_touch(page, cdp, pose)
    page.clock.resume()
    import_twin(page, *adoption)
    # The wall frame must open the gallery without starting a drag.
    frame = page.locator("#red-picture-frame")
    place = frame.get_attribute("transform")
    right_tap.tap()
    frame.tap()
    chooser = page.get_by_role("dialog", name="Select a Picture")
    expect(chooser).to_be_visible()
    expect(right_tap).to_have_attribute("aria-pressed", "false")
    expect(frame).to_have_attribute("transform", place)
    chooser.get_by_role("button", name="Cancel").tap()
    expect(chooser).to_be_hidden()
    # Releasing a pan must allow Go To immediately, before Fit Room resets the drag.
    pan_room(page.locator('.scene[data-room="Nursery"]'))
    page.locator('button[popovertarget="house-goto"]').tap()
    expect(page.locator('#house-goto [aria-current="location"]')).to_have_text("Nursery")
    page.locator('[data-go-to="Family Room"]').tap()
    expect(page.locator("#house-goto")).to_be_hidden()
    expect(page.locator("#house-room")).to_have_text("Family Room")
    family = page.locator('.scene[data-room="Family Room"]')
    expect(family).to_have_js_property("inert", True)
    assert view.evaluate("node => node.scrollLeft") > 0
    page.locator("#house-fit").tap()
    expect(family).to_have_js_property("inert", False)
    assert not errors, errors
    page.close()


def import_twin(page, file, source, stamp):
    """Accept the proposed name and keep both babies in the phone household."""
    roster = page.locator("#babyz-stock-list")
    previous = roster.input_value()
    name = baby_name("two")
    proposed = name[:10] + " 2"
    questions = []

    def accept(dialog):
        questions.append(dialog.message)
        dialog.accept()

    page.once("dialog", accept)
    open_menu(page, "babies")
    with page.expect_file_chooser() as picker:
        page.locator("#babyz-stock-import").tap()
    with page.expect_navigation(timeout=60000):
        picker.value.set_files(file)
    wait_house_ready(page)
    assert name in questions[0] and proposed in questions[0]
    expect(roster.locator("option")).to_have_count(2)
    assert set(roster.locator("option").all_text_contents()) == {name, proposed}
    assert roster.input_value() not in (previous, source)
    expect(page.locator("#babyz-stock-name")).to_have_value(proposed)
    expect(page.locator("#house-room")).to_have_text("Nursery")
    expect(page.locator("#baby-care")).to_have_attribute("data-last-meal-time", stamp)
    live = page.locator("#baby-live")
    expect(live).to_have_attribute("data-appearance", "WGX")
    expect(live).to_have_attribute("data-seed", TWIN_CODE.split("-")[0])
    assert live.evaluate("data => JSON.parse(data.dataset.clothes).worn") == [
        "Yellow TShirt", "Diamond Shorts", "Yellow Socks"]


def check_teaching(page):
    """Use the Playroom's own vocabulary and a room toy without connecting a microphone."""
    say = page.locator("#babyz-say")
    word = page.locator("#babyz-say-word")
    progress = page.locator("#babyz-say-progress")
    yes, no = page.locator("#babyz-say-yes"), page.locator("#babyz-say-no")
    open_menu(page, "speech")
    expect(page.locator("#babyz-teach")).to_be_visible()
    # The Nursery's picture books also offer prompts without a baby pronunciation.
    assert {"apple", "three", "a", "yellow"} <= set(word.locator("option").all_text_contents())
    word.select_option(label="a")
    expect(progress).to_contain_text("picture book")
    assert say.get_attribute("data-mic") != "on"
    page.evaluate("""() => {
      window.lessons = [];
      document.addEventListener("babyz-resume-after-held", e => lessons.push(e.detail.goal));
    }""")
    # The baby may be busy with one toy or give up reaching it. The ordinary
    # praise buttons also become enabled when a lesson ends without a reply.
    # Only answer during an actual turn, after observing the wait for that word.
    for i in range(16):
        word.select_option(label="rattle" if i % 2 == 0 else "ball")
        page.locator("#babyz-teach").press("Enter")
        page.clock.run_for(300)
        if not yes.is_disabled():
            continue
        expect(progress).not_to_contain_text("picture book")
        expect(progress).to_contain_text("Wait")
        expect(no).to_be_disabled()
        for _ in range(180):
            page.clock.run_for(90)
            if yes.is_enabled():
                break
        if "Yes or No now" in progress.text_content():
            break
        if yes.is_disabled():
            raise AssertionError(("Lesson did not advance", page.evaluate("lessons"), progress.text_content()))
    else:
        raise AssertionError((page.evaluate("lessons"), page.locator("#babyz-lesson").text_content(),
                              progress.text_content()))
    assert page.evaluate("lessons.includes('teach')")
    expect(progress).to_contain_text("Yes or No now")
    expect(yes).to_be_enabled()
    expect(no).to_be_enabled()
    yes.press("Enter")
    page.clock.run_for(150)
    expect(progress).to_contain_text("Heard Yes")
    expect(yes).to_be_disabled()
    page.keyboard.press("Escape")
    assert say.get_attribute("data-mic") != "on"


def check(url):
    house = urljoin(url, "/babyz/")
    resources = (house, urljoin(url, "/shared/"), urljoin(url, "/vendor/"))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page(accept_downloads=True, viewport={"width": 1280, "height": 1080})
            page.set_default_timeout(15000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}")
                    if response.url.startswith(resources) and response.status >= 400 else None)
            page.clock.install()
            fetched = []
            def note_asset(request):
                if request.url.startswith(house) and not request.url.startswith(house + "icons/"):
                    fetched.append(request.url)
            page.on("request", note_asset)
            print("Babyz: Open the house from the chooser", flush=True)
            page.goto(urljoin(house, "/games/"))
            page.remove_listener("request", note_asset)
            tile = page.locator('a[data-game="babyz"]')
            expect(tile).to_have_attribute("href", "/babyz/")
            expect(tile).to_contain_text("Play in browser")
            card = tile.locator("..")
            release = "https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-"
            for platform, suffix in (("Windows", "windows-x64.exe"), ("macOS", "macos-universal.dmg"), ("Linux", "linux-x64.deb")):
                link = card.get_by_role("link", name=f"Download Babyz Reframed {platform}", exact=True)
                expect(link).to_be_visible()
                expect(link).to_have_attribute("href", release + suffix)
            assert not fetched, fetched
            # Seed just the first load so the baby's script table contains all four choices.
            # The rest of the visit and all reloads use the browser's random source.
            page.evaluate("sessionStorage.setItem('seed-entry', '1')")
            page.add_init_script('''if (window === top && sessionStorage.getItem("seed-entry")) {
              sessionStorage.removeItem("seed-entry");
              const regular = Math.random;
              let word = 0;
              Math.random = () => ((word++ * 37) % 8192) / 8192;
              document.addEventListener("babyz-house-ready", () => { Math.random = regular; }, {once: true});
            }''')
            with page.expect_navigation(url=house, timeout=60000):
                tile.click()
            start_babyz(page)
            expect(page.locator("#house-room")).to_have_text("Playroom")
            hands = page.locator("#babyz-support-hand").evaluate("el => JSON.parse(el.textContent)")
            assert [(f["x"], f["y"]) for f in hands] == [(14, 20), (14, 20), (12, 18), (12, 18)]
            assert len({f["src"] for f in hands if f["src"].startswith("./assets/")}) == 4
            try:
                print("Babyz: Check Help, entry and development", flush=True)
                check_menu_bar(page)
                check_entry_scripts(page)
                check_progress(page)
                print("Babyz: Import, adopt and export babies", flush=True)
                check_import(page)
                check_code_adoption(page)
                print("Babyz: Play in the Nursery and save a twin", flush=True)
                check_nursery_bottle(page)
                check_native_export(page)
                adoption = download_twin(page)
                print("Babyz: Frame a photo, stow a ball and back up", flush=True)
                check_framed_photo(page)
                move_ball(page, stow=True)
                archive = back_up(page)
            except (PlaywrightTimeoutError, AssertionError) as error:
                status = page.evaluate('document.getElementById("babyz-storage-status")?.textContent')
                raise RuntimeError(f"House check failed. Storage reported {status!r}. Load errors {errors[:5]}") from error
            visit(page, "Clothes Closet")
            check_bathtub(page)
            for room in ("Back Yard", "Attic", "Family Room", "Playroom"):
                visit(page, room)
            print("Babyz: Play records, carry a spoon and build with blocks", flush=True)
            check_records(page)
            check_spoon_travel(page)
            check_block_bucket(page)
            if errors:
                raise RuntimeError(f"Babyz house failed to load: {errors[:5]}")
            page.close()
            print("Babyz: Restore the gallery", flush=True)
            check_gallery_restore(browser, house, archive)
            print("Babyz: Use touch controls", flush=True)
            check_touch(browser, house, adoption)
            print("Babyz: Play with three babies", flush=True)
            check_playmates(browser, house, visit=visit, name_baby=name_baby, seat_in_kitchen=seat_in_kitchen)
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--url", help="Game server with a /babyz/ route")
    source.add_argument("--house", type=Path, help="The hosted house directory from the asset build")
    args = parser.parse_args()
    if args.house:
        from tests.babyz.check_browser_authored_nursery import serve_house
        with serve_house(args.house.resolve(strict=True), stock=True) as url:
            check(url)
    else:
        check(args.url)
