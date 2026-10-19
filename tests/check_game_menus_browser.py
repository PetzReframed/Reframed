"""Opt-in isolated Edge checks for scene-first menus; requires a running local server."""

import argparse
import json

from playwright.sync_api import expect, sync_playwright

from tests.check_file_library_browser import AUDIO_PROBE, PROBE, advance, slots


def open_menu(page, name):
    page.locator(f"#game-menu-{name}").click()
    expect(page.locator(f"#game-menu-{name}-items")).to_be_visible()


def command(page, menu, selector):
    open_menu(page, menu)
    if selector == "#local-files":
        page.locator("#game-import-from").click()
    page.locator(selector).click()
    expect(page.locator("#game-menu-overlay")).to_be_hidden()


def close_dialog(page, kind, menu):
    page.locator(f"#{kind}-close").click()
    expect(page.locator(f"#{kind}-dialog")).to_be_hidden()
    expect(page.locator(f"#game-menu-{menu}")).to_be_focused()


def check_menus(browser, root, scale):
    context = browser.new_context(viewport={"width": 320, "height": 740})
    context.add_init_script(PROBE)
    preferences = json.dumps({
        "version": 1, "uiScale": scale, "wideLayout": False, "debug": False,
    })
    context.add_init_script(
        f"localStorage.setItem('petz-online.ui-settings.v1', {json.dumps(preferences)})"
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator("#game-menubar > button")).to_have_text(["File", "Options", "Web", "Help"])
    expect(page.locator(".topbar")).to_be_hidden()
    expect(page.locator(".local-files-controls")).to_be_hidden()
    page.locator("#game-menu-file").focus()
    page.keyboard.press("End")
    expect(page.locator("#game-menu-help")).to_be_focused()
    page.keyboard.press("Home")
    page.keyboard.press("ArrowDown")
    expect(page.locator("#game-import-from")).to_be_focused()
    page.keyboard.press("End")
    expect(page.locator("#game-own-window")).to_be_focused()
    page.keyboard.press("Home")
    page.keyboard.press("ArrowRight")
    expect(page.locator("#local-files")).to_be_focused()
    page.keyboard.press("ArrowLeft")
    expect(page.locator("#game-import-from")).to_be_focused()
    page.keyboard.press("ArrowLeft")
    expect(page.locator("#game-help-info")).to_be_focused()
    page.keyboard.press("ArrowRight")
    expect(page.locator("#game-import-from")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator("#game-menu-file")).to_be_focused()
    expect(page.locator("#game-menu-overlay")).to_be_hidden()

    advance(page, 1, 0)
    baseline = slots(page)
    page.locator("#world").evaluate("""canvas => {
      globalThis.menuCanvasPointers = 0;
      canvas.addEventListener('pointerdown', () => menuCanvasPointers++);
    }""")
    for menu in ("file", "options", "web", "help"):
        open_menu(page, menu)
        assert page.locator("#world").evaluate("canvas => canvas.closest('.canvas-wrap').inert")
        assert page.evaluate("""() => {
          const room = document.querySelector('.playroom').getBoundingClientRect();
          const bar = document.getElementById('game-menubar').getBoundingClientRect();
          const panel = document.querySelector('.game-menu-popup:not([hidden])').getBoundingClientRect();
          return bar.top === room.top && panel.top >= bar.bottom &&
            panel.left >= room.left && panel.right <= room.right + 1 &&
            panel.bottom <= room.bottom + 1 &&
            document.documentElement.scrollWidth <= innerWidth;
        }"""), (scale, menu)
        page.evaluate("document.getElementById('feed').dispatchEvent(new Event('click'))")
        advance(page)
        assert slots(page) == baseline
        page.mouse.click(310, 500)
        expect(page.locator("#game-menu-overlay")).to_be_hidden()
        expect(page.locator(f"#game-menu-{menu}")).to_be_focused()
        assert page.evaluate("menuCanvasPointers") == 0

    open_menu(page, "file")
    page.keyboard.press("Tab")
    expect(page.locator("#game-menu-overlay")).to_be_hidden()
    expect(page.locator("#game-menu-file")).to_be_focused()
    command(page, "file", "#game-pet-panel")
    expect(page.locator("#pet-drawer")).to_be_visible()
    expect(page.locator("#game-pet-close")).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator("#game-menu-file")).to_be_focused()

    toolbox_open = page.locator("#game-toolbox").evaluate("element => element.open")
    command(page, "options", "#game-toolbox-toggle")
    assert page.locator("#game-toolbox").evaluate("element => element.open") != toolbox_open
    command(page, "options", "#game-toolbox-toggle")
    command(page, "options", "#game-settings")
    expect(page.locator("#settings-dialog")).to_be_visible()
    expect(page.locator("#settings-ui-scale")).to_have_value(str(scale))
    expect(page.locator("#settings-dialog legend")).to_have_text(["Interface", "Debug inspector", "Display"])
    assert page.locator("#settings-dialog").evaluate("element => getComputedStyle(element).borderRadius") == "0px"
    page.locator("#settings-ui-scale").select_option("150" if scale != 150 else "75")
    page.locator("#settings-debug").check()
    page.keyboard.press("Escape")
    expect(page.locator("#settings-dialog")).to_be_hidden()
    command(page, "options", "#game-settings")
    expect(page.locator("#settings-ui-scale")).to_have_value(str(scale))
    expect(page.locator("#settings-debug")).not_to_be_checked()
    expect(page.locator("#settings-fullscreen")).to_be_visible()
    page.locator("#settings-debug").check()
    page.locator("#settings-apply").click()
    close_dialog(page, "settings", "options")
    command(page, "options", "#game-debug")
    expect(page.locator("#debug-snapshot")).to_contain_text('"dialogFrozen": true')
    close_dialog(page, "debug", "options")
    command(page, "file", "#local-files")
    expect(page.locator("#file-library-import")).to_be_enabled(timeout=10000)
    close_dialog(page, "file-library", "file")
    for menu, selector, kind in (
        ("web", "#game-web-info", "web-info"),
        ("help", "#game-help-info", "help"),
    ):
        command(page, menu, selector)
        expect(page.locator(f"#{kind}-dialog")).to_be_visible()
        page.keyboard.press("Shift+Tab")
        expect(page.locator(f"#{kind}-close")).to_be_focused()
        close_dialog(page, kind, menu)
    command(page, "help", "#game-view-link")
    expect(page.locator(".topbar")).to_be_visible()
    expect(page.locator("#game-menubar")).to_be_hidden()
    expect(page.locator("#game-settings")).to_be_visible()
    assert page.url.endswith("?view=workbench")
    assert not errors, errors
    context.close()
    print(f"PASS 320px/{scale}%: menu keyboard, containment, no click-through, modal commands and workbench")


def check_menu_audio(browser, root):
    context = browser.new_context(viewport={"width": 1024, "height": 820})
    context.add_init_script(PROBE + AUDIO_PROBE)
    page = context.new_page()
    page.goto(root + "/original")
    expect(page.locator("#original-sample-load")).to_be_enabled(timeout=30000)
    command(page, "file", "#game-pet-panel")
    page.locator("#original-sample").select_option("chip")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=30000)
    page.locator("#game-pet-close").click()
    if not page.locator("#game-toolbox").evaluate("element => element.open"):
        command(page, "options", "#game-toolbox-toggle")
    page.locator("#original-action-audio").check()
    page.locator("#original-motion").select_option("dog-sniff")
    page.locator("#original-motion-run").click()
    page.wait_for_function(
        "() => libraryAudio.context?.state === 'running' && libraryAudio.starts > 0", polling=100
    )
    advance(page, 1, 0)
    baseline = slots(page)
    open_menu(page, "options")
    page.wait_for_function("() => libraryAudio.context.state === 'suspended'", polling=100)
    advance(page)
    assert slots(page) == baseline
    page.locator("#game-settings").click()
    expect(page.locator("#settings-close")).to_be_focused()
    page.wait_for_function("() => libraryAudio.context.state === 'suspended'", polling=100)
    close_dialog(page, "settings", "options")
    page.wait_for_function("() => libraryAudio.context.state === 'running'", polling=100)
    page.locator("#game-pause").click()
    open_menu(page, "help")
    page.keyboard.press("Escape")
    expect(page.locator("#game-menu-overlay")).to_be_hidden()
    expect(page.locator("#game-pause")).to_have_text("Resume")
    assert page.evaluate("libraryAudio.context.state") == "suspended"
    context.close()
    print("PASS original motion audio: shared menu/dialog suspension, resume and retained manual pause")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8015")
    root = parser.parse_args().url.rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            for scale in (75, 100, 125, 150):
                check_menus(browser, root, scale)
            check_menu_audio(browser, root)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
