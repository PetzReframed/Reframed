"""Feed a baby in the rebuilt house and recover both sides of a meal from browser backups."""

import argparse
from datetime import datetime, timedelta, timezone
from urllib.parse import urljoin

from tests.babyz.baby_fixture import baby_name
from tests.shared import browser_launch_guard  # noqa: F401 (also guard direct script launches)
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, expect, sync_playwright


def visit(page, room):
    page.locator("#house-nav-button").press("Enter")
    page.locator(f'#house-nav button[data-room="{room}"]').press("Enter")
    expect(page.locator("#house-room")).to_have_text(room)
    expect(page.locator(f'section.house-room[data-room="{room}"]')).to_be_visible()


def name_baby(page, role):
    name = baby_name(role)
    page.locator("#babyz-stock-name").fill(name)
    page.locator("#babyz-stock-form button").click()
    expect(page.locator("#babyz-storage-status")).to_contain_text(name)
    return name


def feed(page):
    # As in the authored Kitchen, step the clock so the baby cannot turn between aiming and pressing.
    # The stock room and the baby's frames supply the positions, including the random walk into the room.
    page.clock.pause_at(datetime.now(timezone.utc) + timedelta(seconds=5))
    pose = page.locator("#room-entry-pose")
    bottle = page.locator("#milk-bottle")
    care = page.locator("#baby-care")
    scene = page.locator('.scene[data-room="Kitchen"]')
    scene.evaluate('room => room.scrollIntoView({block: "center"})')
    for _ in range(60):
        page.clock.run_for(120)
        point = pose.evaluate("""pose => {
          if (pose.getAttribute("display") === "none") return null;
          const frame = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
          if (!frame.grabCenter || !frame.hitBalls) return null;
          const [cx, cy] = frame.grabCenter.split(",").map(Number);
          const room = pose.closest(".scene");
          const matrix = pose.getScreenCTM();
          for (const [, x, y, radius] of JSON.parse(frame.hitBalls)) {
            if (radius < 4 || Math.abs(x - cx) > 70 || Math.abs(y - cy) > 70) continue;
            const p = new DOMPoint(x, y).matrixTransform(matrix);
            const target = document.elementFromPoint(p.x, p.y);
            if (target?.closest(".scene") === room &&
                !target.closest("input,button,.movable-toy,.diaper-genie,#babyz-chest")) return [p.x, p.y];
          }
          return null;
        }""")
        if point:
            break
    assert point, f"No reachable baby in the Kitchen at {pose.get_attribute('transform')}"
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

    # The seated state first accepts a bottle on its fourth update. Put its nipple over the mouth then.
    page.clock.run_for(60)
    page.locator("#milk-bottle > rect").hover()
    page.mouse.down()
    expect(bottle).to_have_attribute("data-held", "true")
    page.mouse.move(*pose.evaluate("""pose => {
      const frame = document.getElementById(pose.getAttribute("href").slice(1)).dataset;
      const bottle = document.getElementById("milk-bottle").dataset;
      const [x, y] = frame.suckleBall.split(",").map(Number);
      const [hx, hy] = bottle.holdBall.split(",").map(Number);
      const [nx, ny] = bottle.nippleBall.split(",").map(Number);
      const p = new DOMPoint(x + hx - nx, y + hy - ny).matrixTransform(pose.getScreenCTM());
      return [p.x, p.y];
    }"""))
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
    page.clock.resume()
    return stamp


def back_up(page):
    with page.expect_download() as pending:
        page.locator("#babyz-back-up").click()
    archive = pending.value
    return {"name": archive.suggested_filename, "mimeType": "application/zip", "buffer": archive.path().read_bytes()}


def check_progress(page):
    panel = page.locator("#babyz-storage")
    identity = panel.get_attribute("data-adoption-id")
    assert identity

    choices = page.locator("#babyz-stock-appearance")
    options = choices.locator("option").evaluate_all("list => list.map(option => option.value)")
    forms = page.locator("#baby-live").evaluate("data => Object.keys(JSON.parse(data.textContent).appearances.forms)")
    assert len(forms) == 16 and sorted(options) == ["", *sorted(forms)]
    selected = options[-1]

    def check_kept(room, name, stamp):
        expect(page.locator("#house-room")).to_have_text(room)
        expect(panel).to_have_attribute("data-adoption-id", identity)
        expect(page.locator("#babyz-stock-name")).to_have_value(name)
        expect(choices).to_have_value(selected if room == "Kitchen" else "")
        expect(page.locator("#baby-care")).to_have_attribute("data-last-meal-time", stamp)

    first_name = name_baby(page, "house")
    visit(page, "Nursery")
    first_stamp = page.locator("#baby-care").get_attribute("data-last-meal-time")
    initial = back_up(page)
    choices.select_option(selected)
    with page.expect_navigation(timeout=60000):
        new_name = baby_name("renamed")
        page.locator("#babyz-stock-name").fill(new_name)
        page.locator("#babyz-stock-form button").click()
    expect(page.locator("#baby-live")).to_have_attribute("data-appearance", selected)
    assert page.evaluate("""code => {
      const chosen = JSON.parse(document.getElementById("baby-live").textContent).appearances.forms[code];
      const eyes = document.getElementById("baby-eyes").dataset;
      return eyes.upper === chosen.lids.upper && eyes.skin === chosen.lids.skin;
    }""", selected)
    visit(page, "Kitchen")
    stamp = feed(page)
    assert stamp != first_stamp
    page.reload(timeout=60000)
    check_kept("Kitchen", new_name, stamp)
    fed = back_up(page)
    visit(page, "Family Room")
    page.evaluate("""value => {
      localStorage.setItem("petz-check", value);
      localStorage.setItem("oddballz.check", value);
    }""", new_name)
    for archive, room, name, meal in ((initial, "Nursery", first_name, first_stamp), (fed, "Kitchen", new_name, stamp)):
        with page.expect_file_chooser() as chooser:
            page.locator("#babyz-restore").click()
        with page.expect_navigation(timeout=60000):
            chooser.value.set_files(archive)
        check_kept(room, name, meal)
        assert page.evaluate("[localStorage.getItem('petz-check'), localStorage.getItem('oddballz.check')]") == [
            new_name, new_name]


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
            page.goto(house, timeout=60000)
            expect(page.locator("#house-room")).to_have_text("Playroom")
            try:
                check_progress(page)
            except PlaywrightTimeoutError as error:
                status = page.evaluate('document.getElementById("babyz-storage-status")?.textContent')
                raise RuntimeError(f"House check timed out. Storage reported {status!r}. Load errors {errors[:5]}") from error
            for room in ("Clothes Closet", "Back Yard", "Attic", "Family Room", "Playroom"):
                visit(page, room)
            if errors:
                raise RuntimeError(f"Babyz house failed to load: {errors[:5]}")
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    check(parser.parse_args().url)
