"""Validate the intermediate scene-first shell, not original UI/artwork fidelity."""

import argparse
import math

from playwright.sync_api import expect, sync_playwright

from tests.check_file_library_browser import PROBE, advance, slots


def menu_command(page, menu, command):
    page.locator(f"#game-menu-{menu}").click()
    page.locator(f"#{command}").click()


def check_window(browser, root, width, height):
    context = browser.new_context(viewport={"width": width, "height": height})
    context.add_init_script(PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator(".topbar")).to_be_hidden()
    expect(page.locator(".intro")).to_be_hidden()
    expect(page.locator("#pet-drawer")).to_be_hidden()
    geometry = page.evaluate("""() => {
      const canvas = document.getElementById('world').getBoundingClientRect();
      const menu = document.querySelector('.local-files-controls').getBoundingClientRect();
      return {x: canvas.x, y: canvas.y, w: canvas.width, h: canvas.height,
        menuBottom: menu.bottom, menuTop: menu.top,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight};
    }""")
    assert geometry["menuTop"] == 0
    assert geometry["y"] >= geometry["menuBottom"]
    assert geometry["w"] > 0 and math.isclose(geometry["w"] / geometry["h"], 4 / 3, abs_tol=.001)
    assert geometry["scrollWidth"] <= width and geometry["scrollHeight"] <= height
    advance(page, 1, 0)
    baseline = slots(page)
    menu_command(page, "file", "game-pet-panel")
    expect(page.locator("#pet-drawer")).to_be_visible()
    expect(page.locator("#game-pet-close")).to_be_focused()
    expect(page.locator("#pet-name")).to_have_text("Mochi")
    page.keyboard.press("Escape")
    expect(page.locator("#pet-drawer")).to_be_hidden()
    expect(page.locator("#game-menu-file")).to_be_focused()
    expect(page.locator("#feed")).to_be_hidden()
    menu_command(page, "options", "game-settings")
    expect(page.locator("#settings-dialog")).to_be_visible()
    expect(page.locator("#settings-close")).to_be_focused()
    page.locator("#settings-ui-scale").select_option("150")
    page.locator("#settings-apply").click()
    advance(page)
    assert slots(page) == baseline
    page.keyboard.press("Escape")
    expect(page.locator("#settings-dialog")).to_be_hidden()
    menu_command(page, "options", "game-toolbox-toggle")
    expect(page.locator("#feed")).to_be_visible()
    page.locator("#carry").click()
    expect(page.locator("#carry")).to_have_text("Put down")
    page.locator('[data-carry-move="ArrowRight"]').click()
    page.locator("#carry").click()
    after = slots(page)
    assert after != baseline
    menu_command(page, "file", "game-import-from")
    page.locator("#local-files").click()
    expect(page.locator("#file-library-dialog")).to_be_visible()
    expect(page.locator("#file-library-import")).to_be_enabled(timeout=10000)
    page.locator("#file-library-close").click()
    expect(page.locator("#file-library-dialog")).to_be_hidden()
    menu_command(page, "help", "game-view-link")
    expect(page.locator(".topbar")).to_be_visible()
    expect(page.locator("#pet-drawer")).to_be_visible()
    expect(page.locator("#game-toolbox")).to_be_hidden()
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator("#game-view-link")).to_have_text("Game view")
    assert page.url.endswith("?view=workbench")
    page.locator("#game-view-link").click()
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator(".topbar")).to_be_hidden()
    assert not errors, errors
    context.close()
    print(f"PASS {width}x{height}: scene fit, top controls, drawer focus, toolbox/carry, modal freeze, library and workbench round-trip")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8015")
    root = parser.parse_args().url.rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            for width, height in ((320, 740), (1024, 820), (1900, 1002)):
                check_window(browser, root, width, height)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
