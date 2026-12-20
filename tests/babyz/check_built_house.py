"""Visit the rebuilt house and recover a named baby's care from a browser backup."""

import argparse
from urllib.parse import urljoin

from tests.babyz.baby_fixture import baby_name
from tests.shared import browser_launch_guard  # noqa: F401 (also guard direct script launches)
from playwright.sync_api import expect, sync_playwright


def visit(page, room):
    page.locator("#house-nav-button").press("Enter")
    page.locator(f'#house-nav button[data-room="{room}"]').press("Enter")
    expect(page.locator("#house-room")).to_have_text(room)
    expect(page.locator(f'section.house-room[data-room="{room}"]')).to_be_visible()


def name_baby(page):
    name = baby_name("house")
    page.locator("#babyz-stock-name").fill(name)
    page.locator("#babyz-stock-form button").click()
    expect(page.locator("#babyz-storage-status")).to_contain_text(name)
    return name


def meal(page):
    # The authored Kitchen covers dragging the baby and bottle. Here start from the completed suckle's event
    # so a moving baby's random turn and the size of the room cannot move the target between pointer events.
    before, after, stamp = page.locator("#baby-care").evaluate("""output => {
      const before = Number(output.dataset.fullness);
      const flavor = Number(document.getElementById("milk-bottle").dataset.flavor);
      document.dispatchEvent(new CustomEvent("babyz-meal", {detail: {flavor}}));
      return [before, Number(output.dataset.fullness), output.dataset.lastMealTime];
    }""")
    assert after == before + 4 and int(stamp) > 0, (before, after, stamp)
    return stamp


def check_progress(page, name):
    panel = page.locator("#babyz-storage")
    identity = panel.get_attribute("data-adoption-id")
    assert identity
    first = meal(page)

    def check_kept():
        # Fullness can fall on the first update and during a walk. The meal time stays until the next feeding.
        expect(page.locator("#house-room")).to_have_text("Kitchen")
        expect(panel).to_have_attribute("data-adoption-id", identity)
        expect(page.locator("#babyz-stock-name")).to_have_value(name)
        expect(page.locator("#baby-care")).to_have_attribute("data-last-meal-time", first)

    page.reload(timeout=60000)
    check_kept()
    with page.expect_download() as pending:
        page.locator("#babyz-back-up").click()
    archive = pending.value
    page.wait_for_function("first => Math.floor(Date.now() / 1000) > Number(first)", arg=first)
    second = meal(page)
    assert second != first
    visit(page, "Family Room")
    page.evaluate("""value => {
      localStorage.setItem("petz-check", value);
      localStorage.setItem("oddballz.check", value);
    }""", name)
    with page.expect_file_chooser() as chooser:
        page.locator("#babyz-restore").click()
    with page.expect_navigation(timeout=60000):
        chooser.value.set_files({"name": archive.suggested_filename, "mimeType": "application/zip",
                                 "buffer": archive.path().read_bytes()})
    check_kept()
    assert page.evaluate("[localStorage.getItem('petz-check'), localStorage.getItem('oddballz.check')]") == [name, name]


def check(url):
    house = urljoin(url, "/babyz/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page(accept_downloads=True)
            page.set_default_timeout(15000)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("response", lambda response: errors.append(f"{response.status} {response.url}")
                    if response.url.startswith(house) and response.status >= 400 else None)
            page.goto(house, timeout=60000)
            expect(page.locator("#house-room")).to_have_text("Playroom")
            name = name_baby(page)
            visit(page, "Nursery")
            visit(page, "Kitchen")
            check_progress(page, name)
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
