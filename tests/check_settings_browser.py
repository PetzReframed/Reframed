"""Opt-in Edge checks for contained settings, UI scaling, fullscreen and live debug."""

import argparse
import json
import math

from playwright.sync_api import expect, sync_playwright

from tests.check_file_library_browser import AUDIO_PROBE, PROBE, advance, slots

SETTINGS_KEY = "petz-online.ui-settings.v1"


def open_panel(page, kind):
    page.locator(f"#game-{kind}").click()
    expect(page.locator(f"#{kind}-dialog")).to_be_visible()
    expect(page.locator(f"#{kind}-close")).to_be_focused()
    if kind == "settings":
        expect(page.locator("#settings-display")).to_contain_text("Viewport:")
    else:
        expect(page.locator("#debug-snapshot")).to_contain_text('"dialogFrozen": true')


def close_panel(page, kind):
    page.locator(f"#{kind}-close").click()
    expect(page.locator(f"#{kind}-dialog")).to_be_hidden()
    expect(page.locator(f"#game-{kind}")).to_be_focused()


def apply_settings(page, scale, wide=False, debug=False):
    page.locator("#settings-ui-scale").select_option(str(scale))
    page.locator("#settings-wide").set_checked(wide)
    page.locator("#settings-debug").set_checked(debug)
    page.locator("#settings-apply").click()
    expect(page.locator("#settings-status")).to_have_text("Settings applied and saved in this browser.")


def contained(page, kind):
    assert page.evaluate("""kind => {
      const room = document.querySelector('.playroom').getBoundingClientRect();
      const dialog = document.getElementById(kind + '-dialog').getBoundingClientRect();
      return dialog.left >= room.left - 1 && dialog.right <= room.right + 1 &&
        dialog.top >= room.top - 1 && dialog.bottom <= room.bottom + 1 &&
        document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('#' + kind + '-dialog button, #' + kind + '-dialog select')]
          .every(element => {
            const box = element.getBoundingClientRect();
            return box.left >= dialog.left && box.right <= dialog.right;
          });
    }""", kind), f"{kind} escaped the game container"


def snapshot(page):
    return json.loads(page.locator("#debug-snapshot").inner_text())


def check_layout(browser, root, width):
    context = browser.new_context(viewport={"width": width, "height": 1000})
    context.add_init_script(PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=20000)
    expect(page.locator("#game-debug")).to_be_hidden()
    page.evaluate("() => document.getElementById('game-debug').dispatchEvent(new Event('click'))")
    expect(page.locator("#debug-dialog")).to_be_hidden()
    advance(page, 1, 0)
    before = slots(page)
    pixels = page.locator("#world").evaluate("canvas => canvas.toDataURL()")
    previous_scale = 100
    for scale in (75, 100, 125, 150):
        open_panel(page, "settings")
        page.locator("#settings-ui-scale").select_option("150")
        page.keyboard.press("Escape")
        expect(page.locator("#settings-dialog")).to_be_hidden()
        open_panel(page, "settings")
        expect(page.locator("#settings-ui-scale")).to_have_value(str(previous_scale))
        apply_settings(page, scale, wide=True, debug=True)
        previous_scale = scale
        font = page.locator("#feed").evaluate("element => parseFloat(getComputedStyle(element).fontSize)")
        assert math.isclose(font, 11 * scale / 100, abs_tol=.001), (scale, font)
        contained(page, "settings")
        page.locator("#settings-close").focus()
        page.keyboard.press("Shift+Tab")
        expect(page.locator("#settings-fullscreen")).to_be_focused()
        page.keyboard.press("Tab")
        expect(page.locator("#settings-close")).to_be_focused()
        assert page.locator("aside").evaluate("element => element.inert")
        page.evaluate("() => document.getElementById('feed').dispatchEvent(new Event('click'))")
        advance(page)
        assert slots(page) == before
        assert page.locator("#world").evaluate("canvas => canvas.toDataURL()") == pixels
        close_panel(page, "settings")
        geometry = page.locator("#world").evaluate("""canvas => {
          const rect = canvas.getBoundingClientRect();
          return {width: rect.width, height: rect.height, backing: [canvas.width, canvas.height]};
        }""")
        assert geometry["backing"] == [1024, 768]
        assert math.isclose(geometry["width"] / geometry["height"], 4 / 3, abs_tol=.001)
        assert geometry["height"] <= 651
        assert page.locator("#carry").evaluate("element => element.getBoundingClientRect().height") >= 44
        open_panel(page, "debug")
        report = snapshot(page)
        assert report["mode"] == "prototype" and report["pet"]["position"]["x"] == 512
        assert report["rendering"]["frames"] > 0
        assert report["simulation"]["dialogFrozen"] and not report["simulation"]["paused"]
        assert report["audio"]["context"] == "not created"
        contained(page, "debug")
        advance(page)
        page.locator("#debug-refresh").click()
        assert snapshot(page) == report
        assert slots(page) == before
        close_panel(page, "debug")

    page.reload()
    expect(page.locator("#game-settings")).to_be_enabled(timeout=20000)
    expect(page.locator("#game-debug")).to_be_visible()
    open_panel(page, "settings")
    expect(page.locator("#settings-ui-scale")).to_have_value("150")
    expect(page.locator("#settings-wide")).to_be_checked()
    apply_settings(page, 150, wide=True, debug=False)
    close_panel(page, "settings")
    expect(page.locator("#game-debug")).to_be_hidden()
    page.evaluate("() => document.getElementById('game-debug').dispatchEvent(new Event('click'))")
    expect(page.locator("#debug-dialog")).to_be_hidden()
    open_panel(page, "settings")
    apply_settings(page, 150, wide=True, debug=True)
    close_panel(page, "settings")
    canvas = page.locator("#world")
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    assert box
    canvas.evaluate("""canvas => canvas.addEventListener('pointerdown', event => {
      const rect = canvas.getBoundingClientRect();
      globalThis.settingsPointer = {
        x: (event.clientX - rect.left) * 1024 / rect.width,
        y: (event.clientY - rect.top) * 768 / rect.height
      };
    }, {once: true})""")
    canvas.click(position={"x": box["width"] * 900 / 1024, "y": box["height"] * 675 / 768})
    expected_position = page.evaluate("() => settingsPointer")
    # Browser automation can quantize the requested click to a CSS pixel.
    assert abs(expected_position["x"] - 900) <= 1024 / box["width"]
    assert abs(expected_position["y"] - 675) <= 768 / box["height"]
    open_panel(page, "debug")
    assert snapshot(page)["movement"]["target"] == expected_position
    close_panel(page, "debug")
    advance(page, 1, 0)
    advance(page, 100, 50)
    open_panel(page, "debug")
    position = snapshot(page)["pet"]["position"]
    # The existing movement loop considers a target reached within one native unit.
    assert math.hypot(position["x"] - expected_position["x"], position["y"] - expected_position["y"]) <= 1 + 1e-8
    close_panel(page, "debug")
    assert not errors, errors
    context.close()
    print(f"PASS {width}px: all UI scales, wide layout, unchanged canvas/pet, focus/freeze, saved preferences, debug gating and pointer mapping")


def check_fullscreen(browser, root):
    context = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=2)
    context.add_init_script(PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=20000)
    baseline = slots(page)
    open_panel(page, "settings")
    expect(page.locator("#settings-display")).to_contain_text("Device pixel ratio: 2.")
    page.locator("#settings-fullscreen").click()
    page.wait_for_function("() => document.fullscreenElement === document.querySelector('.workspace')", polling=100)
    expect(page.locator("#settings-fullscreen")).to_have_text("Exit fullscreen")
    contained(page, "settings")
    page.locator("#settings-fullscreen").click()
    page.wait_for_function("() => !document.fullscreenElement", polling=100)
    expect(page.locator("#settings-fullscreen")).to_have_text("Enter fullscreen")
    page.evaluate("""() => {
      const workspace = document.querySelector('.workspace');
      globalThis.actualFullscreen = workspace.requestFullscreen;
      workspace.requestFullscreen = async () => { throw Error('Injected fullscreen denial'); };
    }""")
    page.locator("#settings-fullscreen").click()
    expect(page.locator("#settings-error")).to_contain_text("Injected fullscreen denial")
    expect(page.locator("#settings-fullscreen")).to_be_enabled()
    page.evaluate("""() => {
      document.querySelector('.workspace').requestFullscreen = () => new Promise((resolve, reject) => {
        globalThis.rejectFullscreen = reject;
      });
    }""")
    page.locator("#settings-fullscreen").click()
    expect(page.locator("#settings-fullscreen")).to_be_disabled()
    close_panel(page, "settings")
    open_panel(page, "settings")
    expect(page.locator("#settings-fullscreen")).to_be_disabled()
    page.evaluate("() => rejectFullscreen(Error('Injected late fullscreen denial'))")
    expect(page.locator("#error")).to_contain_text("Injected late fullscreen denial")
    expect(page.locator("#settings-error")).to_be_hidden()
    expect(page.locator("#settings-fullscreen")).to_be_enabled()
    page.evaluate("""() => {
      document.querySelector('.workspace').requestFullscreen = actualFullscreen;
      Object.defineProperty(document, 'fullscreenEnabled', {configurable: true, value: false});
      window.dispatchEvent(new Event('resize'));
    }""")
    expect(page.locator("#settings-fullscreen")).to_be_disabled()
    expect(page.locator("#settings-display")).to_contain_text("Fullscreen is unavailable")
    page.set_viewport_size({"width": 1600, "height": 1000})
    expect(page.locator("#settings-display")).to_contain_text("Viewport: 1600 x 1000")
    assert slots(page) == baseline
    close_panel(page, "settings")
    assert not errors, errors
    context.close()
    print("PASS: real fullscreen entry/exit, denial, unavailable API and resize reporting without gameplay changes")


def check_preferences_failure(browser, root):
    context = browser.new_context()
    context.add_init_script(PROBE + f"""
    localStorage.setItem('{SETTINGS_KEY}', 'unsupported settings');
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {{
      if (key === '{SETTINGS_KEY}') throw Error('Injected settings quota failure');
      return set.call(this, key, value);
    }};
    """)
    page = context.new_page()
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=20000)
    baseline = slots(page)
    open_panel(page, "settings")
    expect(page.locator("#settings-error")).to_contain_text("Defaults are in use")
    expect(page.locator("#settings-ui-scale")).to_have_value("100")
    page.locator("#settings-ui-scale").select_option("125")
    page.locator("#settings-apply").click()
    expect(page.locator("#settings-status")).to_have_text("Settings applied for this tab only.")
    expect(page.locator("#settings-error")).to_contain_text("Injected settings quota failure")
    assert page.evaluate("key => localStorage.getItem(key)", SETTINGS_KEY) == "unsupported settings"
    assert slots(page) == baseline
    close_panel(page, "settings")
    context.close()
    print("PASS: malformed preferences retained, explicit tab-only settings after failed persistence, unchanged gameplay slots")


def check_original_debug(browser, root):
    context = browser.new_context()
    context.add_init_script(PROBE + AUDIO_PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root + "/original")
    expect(page.locator("#original-sample-load")).to_be_enabled(timeout=20000)
    page.locator("#original-sample").select_option("chip")
    page.locator("#original-sample-load").click()
    expect(page.locator("#pet-name")).to_have_text("Chip", timeout=20000)
    page.locator("#original-action").fill("133")
    page.locator("#original-action-audio").check()
    page.locator("#original-action-run").click()
    expect(page.locator("#original-action-run")).to_be_enabled(timeout=30000)
    page.wait_for_function("() => libraryAudio.context?.state === 'running' && libraryAudio.starts > 0", polling=100)
    expect(page.locator("#game-settings")).to_be_enabled()
    advance(page, 1, 0)
    baseline = slots(page)
    open_panel(page, "settings")
    assert page.evaluate("() => libraryAudio.context.state") == "suspended"
    apply_settings(page, 125, debug=True)
    close_panel(page, "settings")
    page.wait_for_function("() => libraryAudio.context.state === 'running'", polling=100)
    open_panel(page, "debug")
    report = snapshot(page)
    assert report["mode"] == "original-copy" and report["pet"]["name"] == "Chip"
    assert report["action"]["id"] == 133 and report["audio"]["context"] == "suspended"
    assert report["pet"]["savedBrainSnapshot"] == json.loads(baseline[1])["original"]["brainValues"]
    advance(page)
    page.locator("#debug-refresh").click()
    refreshed = snapshot(page)
    assert refreshed == report, {key: (report[key], refreshed[key]) for key in report if report[key] != refreshed[key]}
    assert slots(page) == baseline
    close_panel(page, "debug")
    page.wait_for_function("() => libraryAudio.context.state === 'running'", polling=100)
    page.locator("#game-pause").click()
    open_panel(page, "debug")
    assert snapshot(page)["simulation"]["paused"]
    close_panel(page, "debug")
    expect(page.locator("#game-pause")).to_have_text("Resume")
    assert page.evaluate("() => libraryAudio.context.state") == "suspended"
    assert not errors, errors
    context.close()
    print("PASS: original live action/brain/audio inspection, modal suspension/resume and retained manual pause")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    root = parser.parse_args().url.rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            for width in (320, 375, 1280, 3440):
                check_layout(browser, root, width)
            check_fullscreen(browser, root)
            check_preferences_failure(browser, root)
            check_original_debug(browser, root)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
