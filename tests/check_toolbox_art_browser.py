"""Opt-in isolated Edge checks for original suitcase composition and independent loading."""

import argparse
import json
import math

from playwright.sync_api import expect, sync_playwright

from tests.check_file_library_browser import PROBE, advance, slots


def new_page(browser, width=320, scale=100):
    context = browser.new_context(viewport={"width": width, "height": 820})
    context.add_init_script(PROBE)
    settings = json.dumps({
        "version": 1, "uiScale": scale, "wideLayout": False, "debug": False,
    })
    context.add_init_script(
        f"localStorage.setItem('petz-online.ui-settings.v1', {json.dumps(settings)})"
    )
    return context, context.new_page()


def check_composition(browser, root, width, scale):
    context, page = new_page(browser, width, scale)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator("#game-suitcase")).to_be_visible(timeout=15000)
    expect(page.locator("#game-toolbox-art-notice")).to_be_hidden()
    geometry = page.evaluate("""() => {
      const rect = id => document.getElementById(id).getBoundingClientRect().toJSON();
      return {world:rect('world'), art:rect('game-suitcase'), base:rect('game-suitcase-base'),
        door:rect('game-suitcase-door'), images:[...document.querySelectorAll('#game-suitcase img')]
          .map(image => ({width:image.naturalWidth,height:image.naturalHeight,src:image.src,complete:image.complete})),
        scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight};
    }""")
    world, art, door = geometry["world"], geometry["art"], geometry["door"]
    factor = world["width"] / 1024
    for actual, expected in (
        (art["width"], 256 * factor), (art["height"], 222 * factor),
        (art["left"], world["left"]), (art["bottom"], world["bottom"]),
        (door["left"] - art["left"], 9 * factor),
        (door["top"] - art["top"], 112 * factor),
        (door["width"], 85 * factor), (door["height"], 98 * factor),
    ):
        assert math.isclose(actual, expected, abs_tol=0.1), (actual, expected, width, scale)
    assert geometry["base"] == art
    assert geometry["scrollWidth"] <= width and geometry["scrollHeight"] <= 820
    assert [(image["width"], image["height"]) for image in geometry["images"]] == [(256, 222), (85, 98)]
    assert all(image["complete"] for image in geometry["images"])
    assert geometry["images"][0]["src"].endswith("/api/ui/toolbox/CASE/SizeBA/0")
    assert geometry["images"][1]["src"].endswith("/api/ui/toolbox/CASE/DoorA/0")
    assert page.locator("#game-suitcase button, #game-suitcase a").count() == 0
    advance(page, 1, 0)
    baseline = slots(page)
    page.locator("#world").evaluate("""canvas => {
      globalThis.artCanvasPointers = 0;
      canvas.addEventListener('pointerdown', () => artCanvasPointers++);
    }""")
    page.locator("#game-suitcase").click()
    assert page.evaluate("artCanvasPointers") == 0
    assert slots(page) == baseline
    expect(page.locator("#feed")).to_be_hidden()
    summary = page.locator("#game-toolbox > summary")
    assert summary.bounding_box()["height"] >= 44
    summary.focus()
    page.keyboard.press("Enter")
    expect(page.locator("#feed")).to_be_visible()
    assert page.locator("#feed").bounding_box()["height"] >= 44
    assert page.locator("#game-toolbox").evaluate("""element => {
      const rect=element.getBoundingClientRect(), room=element.closest('.playroom').getBoundingClientRect();
      return rect.left>=room.left && rect.right<=room.right && rect.top>=room.top && rect.bottom<=room.bottom;
    }""")
    summary.click()
    expect(page.locator("#feed")).to_be_hidden()
    expect(page.locator("#game-suitcase")).to_be_visible()
    assert not errors, errors
    context.close()
    print(f"PASS suitcase {width}px/{scale}%: native aspect/origins, no fake actions, accessible controls tray")


def check_failure_and_retry(browser, root, endpoint):
    context, page = new_page(browser)
    page.route(f"**{endpoint}", lambda route: route.fulfill(
        status=503, content_type="application/json", body='{"error":"Injected asset failure"}'
    ))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator("#game-toolbox-art-status")).to_contain_text("Original suitcase artwork unavailable:")
    expect(page.locator("#game-suitcase")).to_be_hidden()
    expect(page.locator("#game-toolbox-art-retry")).to_be_visible()
    page.locator("#game-toolbox > summary").click()
    expect(page.locator("#feed")).to_be_enabled()
    page.locator("#game-toolbox > summary").click()
    page.unroute(f"**{endpoint}")
    page.locator("#game-toolbox-art-retry").click()
    expect(page.locator("#game-suitcase")).to_be_visible(timeout=15000)
    expect(page.locator("#game-toolbox-art-notice")).to_be_hidden()
    context.close()
    print(f"PASS explicit failure/retry: {endpoint}; gameplay initialization unaffected")


def check_independence(browser, root):
    context, page = new_page(browser, 1024)
    page.route("**/api/catalog", lambda route: route.fulfill(
        status=503, content_type="application/json", body='{"error":"Injected catalog failure"}'
    ))
    page.goto(root)
    expect(page.locator("#error")).to_contain_text("Injected catalog failure")
    expect(page.locator("#game-suitcase")).to_be_visible(timeout=15000)
    context.close()
    context, page = new_page(browser, 1024)
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    page.goto(root + "/?view=workbench")
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    expect(page.locator("#game-scene-ui")).to_be_hidden()
    expect(page.locator("#game-toolbox")).to_be_hidden()
    expect(page.locator("#feed")).to_be_visible()
    assert not any("/api/ui/toolbox" in url for url in requests)
    context.close()
    print("PASS independence: artwork survives catalog failure; workbench makes no UI-asset requests")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8016")
    root = parser.parse_args().url.rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            for scale in (75, 100, 125, 150):
                check_composition(browser, root, 320, scale)
            check_composition(browser, root, 1024, 100)
            for endpoint in ("/api/ui/toolbox", "/api/ui/toolbox/CASE/DoorA/0"):
                check_failure_and_retry(browser, root, endpoint)
            check_independence(browser, root)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
