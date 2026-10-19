"""Opt-in actual SCP playback checks for default/adopted pets in the game window."""

import argparse
import json
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

from tests.check_file_library_browser import AUDIO_PROBE, PROBE, advance, slots
from tests.check_game_window_browser import menu_command


def run_motion(page, label):
    page.locator("#original-motion-run").click()
    expect(page.locator("#original-motion-run")).to_be_enabled(timeout=30000)
    expect(page.locator("#original-action-status")).to_contain_text(label)


def adopt(page, breed, name):
    menu_command(page, "file", "game-pet-panel")
    page.locator("#breed").select_option(label=breed)
    page.locator("#name").fill(name)
    page.locator("#adopt").click()
    expect(page.locator("#replacement-dialog")).to_be_visible()
    page.locator("#replacement-confirm").click()
    expect(page.locator("#pet-name")).to_have_text(name, timeout=30000)
    expect(page.locator("#adopt")).to_be_enabled()
    page.locator("#game-pet-close").click()


def check_stock(browser, root, width):
    context = browser.new_context(viewport={"width": width, "height": 1000})
    context.add_init_script(PROBE + AUDIO_PROBE)
    page = context.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    page.evaluate("key => localStorage.setItem(key, 'untouched original slot')",
                  "petz-online.original-copy.v1")
    menu_command(page, "options", "game-toolbox-toggle")
    expect(page.locator("#original-motion")).to_have_value("cat-turn")
    advance(page, 1, 0)
    initial = slots(page)
    requests.clear()
    page.evaluate("""() => {
      const picker = document.getElementById('original-motion');
      picker.add(new Option('Wrong species', 'dog-sniff'));
      picker.value = 'dog-sniff';
      document.getElementById('original-motion-form').dispatchEvent(new Event('submit', {cancelable: true}));
    }""")
    expect(page.locator("#error")).to_contain_text("Choose a supported motion")
    assert not any("/api/scripts/" in request.url for request in requests)
    page.locator("#original-motion").select_option("cat-turn")
    run_motion(page, "Action 1244:")
    assert slots(page) == initial
    assert any("/api/scripts/" in request.url and "action=1244" in request.url for request in requests)
    frames = [request for request in requests if "/api/frames/" in request.url]
    assert len(frames) == 1 and frames[0].method == "POST"
    assert set(json.loads(frames[0].post_data)) == {"frameIds"}
    assert len(json.loads(frames[0].post_data)["frameIds"]) > 1
    assert not any("/api/individual-preview/" in request.url for request in requests)
    advance(page, 1, 0)
    first = page.locator("#world").evaluate("canvas => canvas.toDataURL()")
    advance(page, 3, 50)
    assert page.locator("#world").evaluate("canvas => canvas.toDataURL()") != first
    assert slots(page) == initial
    page.locator("#game-pause").click()
    paused = page.locator("#world").evaluate("canvas => canvas.toDataURL()")
    advance(page)
    assert page.locator("#world").evaluate("canvas => canvas.toDataURL()") == paused
    expect(page.locator("#original-motion-run")).to_be_disabled()
    page.locator("#game-pause").click()
    advance(page, 150, 50)
    expect(page.locator("#original-action-status")).to_contain_text("Completed Small turn")
    run_motion(page, "Action 1244:")
    page.locator("#feed").click()
    expect(page.locator("#original-action-status")).to_contain_text("stopped")
    assert json.loads(slots(page)[0])["fullness"] > json.loads(initial[0])["fullness"]
    assert slots(page)[1] == initial[1]

    # A failed replacement must retain the current trace, not publish partial geometry.
    run_motion(page, "Action 1244:")
    advance(page, 1, 0)
    trace_pixels = page.locator("#world").evaluate("canvas => canvas.toDataURL()")
    page.route("**/api/frames/*", lambda route: route.fulfill(
        status=422, content_type="application/json", body='{"error":"Injected stock frame failure"}'))
    page.locator("#original-motion-run").click()
    expect(page.locator("#error")).to_contain_text("Injected stock frame failure")
    expect(page.locator("#original-motion-run")).to_be_enabled()
    advance(page, 1, 0)
    assert page.locator("#world").evaluate("canvas => canvas.toDataURL()") == trace_pixels
    page.unroute("**/api/frames/*")
    page.locator("#original-action-stop").click()
    # Simulate a stale request returning after a retained-page hide.
    page.evaluate("""() => {
      const fetch = window.fetch;
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        if (String(args[0]).startsWith('/api/frames/')) {
          await new Promise(resolve => { globalThis.releaseStockFrames = resolve; });
        }
        return response;
      };
      globalThis.restoreStockFetch = () => { window.fetch = fetch; };
    }""")
    page.locator("#original-motion-run").click()
    page.wait_for_function("() => Boolean(globalThis.releaseStockFrames)", polling=100)
    page.evaluate("""() => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}));
      releaseStockFrames();
    }""")
    expect(page.locator("#error")).to_contain_text("Original action cancelled")
    expect(page.locator("#original-motion-run")).to_be_enabled()
    expect(page.locator("#original-action-stop")).to_be_disabled()
    page.evaluate("""() => {
      restoreStockFetch();
      window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}));
    }""")
    run_motion(page, "Action 1244:")
    # Adoption must discard trace ownership, never restore the previous breed later.
    adopt(page, "Dalmatian · dog", "Native dog")
    expect(page.locator("#original-motion")).to_have_value("dog-sniff")
    expect(page.locator("#original-action-stop")).to_be_disabled()
    advance(page, 150, 50)
    expect(page.locator("#breed-name")).to_have_text("Dalmatian")
    assert json.loads(slots(page)[0])["name"] == "Native dog"
    page.locator("#original-action-audio").check()
    requests.clear()
    run_motion(page, "Action 133:")
    page.wait_for_function("() => libraryAudio.starts > 0", polling=100)
    assert any("/api/audio/" in request.url for request in requests)
    assert page.evaluate("() => libraryAudio.context.state") == "running"
    baseline = slots(page)
    menu_command(page, "options", "game-settings")
    expect(page.locator("#settings-dialog")).to_be_visible()
    page.wait_for_function("() => libraryAudio.context.state === 'suspended'", polling=100)
    time = page.evaluate("() => libraryAudio.context.currentTime")
    advance(page)
    assert page.evaluate("() => libraryAudio.context.currentTime") == time
    assert slots(page) == baseline
    page.locator("#settings-close").click()
    page.wait_for_function("() => libraryAudio.context.state === 'running'", polling=100)
    page.locator("#original-action-stop").click()
    assert page.evaluate("() => libraryAudio.stops") > 0
    page.route("**/api/audio/*", lambda route: route.fulfill(
        status=422, content_type="application/json", body='{"error":"Injected stock audio failure"}'))
    page.locator("#original-motion-run").click()
    expect(page.locator("#error")).to_contain_text("Injected stock audio failure")
    expect(page.locator("#original-motion-run")).to_be_enabled()
    expect(page.locator("#original-action-stop")).to_be_disabled()
    page.unroute("**/api/audio/*")
    run_motion(page, "Action 133:")
    page.locator("#carry").click()
    expect(page.locator("#original-motion-run")).to_be_disabled()
    expect(page.locator("#original-action-status")).to_contain_text("stopped")
    page.locator("#carry").click()
    page.locator("#original-action-audio").uncheck()

    # The existing numeric preview remains usable and cancels a trace only on success.
    run_motion(page, "Action 133:")
    menu_command(page, "file", "game-pet-panel")
    page.locator("details.lab summary").click()
    page.locator("#animation").fill("1")
    page.locator("#preview-animation").click()
    expect(page.locator("#message")).to_contain_text("Previewing original animation 1")
    expect(page.locator("#original-action-stop")).to_be_disabled()
    page.locator("#game-pet-close").click()
    assert slots(page)[1] == initial[1]
    page.reload()
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    menu_command(page, "options", "game-toolbox-toggle")
    expect(page.locator("#original-motion")).to_have_value("dog-sniff")
    run_motion(page, "Action 133:")
    advance(page, 100, 50)
    expect(page.locator("#original-action-status")).to_contain_text("Completed Sniff")
    assert not errors, errors
    assert all(urlsplit(request.url).hostname == "127.0.0.1"
               for request in requests if not request.url.startswith("blob:"))
    context.close()
    print(f"PASS {width}px: actual stock CAT/DOG SCP+frames/audio, pause, completion, rollback, adoption, carry, preview and reload")


def check_cancel_loading(browser, root):
    context = browser.new_context(viewport={"width": 1280, "height": 1000})
    context.add_init_script(PROBE + AUDIO_PROBE)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(root)
    expect(page.locator("#game-settings")).to_be_enabled(timeout=30000)
    menu_command(page, "options", "game-toolbox-toggle")
    adopt(page, "Dalmatian · dog", "Cancel test")
    baseline = slots(page)
    page.locator("#original-action-audio").check()
    page.evaluate("""() => {
      globalThis.cancelProbe = {path: '', held: false, aborted: 0};
      const fetch = window.fetch;
      window.fetch = (...args) => {
        if (cancelProbe.path && String(args[0]).startsWith(cancelProbe.path)) {
          cancelProbe.path = '';
          cancelProbe.held = true;
          const signal = args[1]?.signal;
          if (!signal) throw Error('Action fetch is missing its cancellation signal');
          return new Promise((resolve, reject) => {
            const abort = () => { cancelProbe.aborted++; reject(signal.reason); };
            signal.addEventListener('abort', abort, {once: true});
            if (signal.aborted) abort();
          });
        }
        return fetch(...args);
      };
    }""")
    for path in ("/api/scripts/", "/api/frames/", "/api/sounds/", "/api/audio/"):
        previous_aborted = page.evaluate("() => cancelProbe.aborted")
        page.evaluate("path => { cancelProbe.path = path; cancelProbe.held = false; }", path)
        page.locator("#original-motion-run").click()
        page.wait_for_function("() => cancelProbe.held", polling=100)
        expect(page.locator("#original-motion-run")).to_be_disabled()
        expect(page.locator("#original-action-stop")).to_have_text("Cancel action load")
        expect(page.locator("#original-action-stop")).to_be_enabled()
        page.locator("#original-action-stop").click()
        expect(page.locator("#original-motion-run")).to_be_enabled()
        expect(page.locator("#error")).to_contain_text("cancelled by Stop")
        expect(page.locator("#original-action-stop")).to_be_disabled()
        assert page.evaluate("() => cancelProbe.aborted") == previous_aborted + 1
        assert slots(page) == baseline
        assert page.evaluate("() => libraryAudio.starts") == 0
    # Audio resume can be blocked before any fetch exists.
    page.evaluate("""() => {
      globalThis.cancelResume = libraryAudio.context.resume;
      libraryAudio.context.resume = () => new Promise(resolve => { globalThis.releaseResume = resolve; });
    }""")
    page.locator("#original-motion-run").click()
    page.wait_for_function("() => Boolean(globalThis.releaseResume)", polling=100)
    page.locator("#original-action-stop").click()
    expect(page.locator("#original-motion-run")).to_be_enabled(timeout=2000)
    expect(page.locator("#error")).to_contain_text("cancelled by Stop")
    page.evaluate("""() => {
      libraryAudio.context.resume = cancelResume;
      releaseResume();
    }""")
    assert page.evaluate("() => libraryAudio.starts") == 0
    page.evaluate("""() => {
      const decode = OfflineAudioContext.prototype.decodeAudioData;
      globalThis.restoreDecode = () => { OfflineAudioContext.prototype.decodeAudioData = decode; };
      OfflineAudioContext.prototype.decodeAudioData = function(...args) {
        return decode.apply(this, args).then(buffer => new Promise(resolve => {
          globalThis.releaseDecode = () => resolve(buffer);
        }));
      };
    }""")
    page.locator("#original-motion-run").click()
    page.wait_for_function("() => Boolean(globalThis.releaseDecode)", polling=100)
    page.locator("#original-action-stop").click()
    expect(page.locator("#original-motion-run")).to_be_enabled(timeout=2000)
    expect(page.locator("#error")).to_contain_text("cancelled by Stop")
    page.evaluate("() => restoreDecode()")
    run_motion(page, "Action 133:")
    page.wait_for_function("() => libraryAudio.starts > 0", polling=100)
    started = page.evaluate("() => libraryAudio.starts")
    page.evaluate("() => releaseDecode()")
    advance(page, 0)
    assert page.evaluate("() => libraryAudio.starts") == started
    expect(page.locator("#original-action-stop")).to_be_enabled()
    # Cancelling a replacement also stops the previous action's voices.
    page.evaluate("() => { cancelProbe.path = '/api/frames/'; cancelProbe.held = false; }")
    page.locator("#original-motion-run").click()
    page.wait_for_function("() => cancelProbe.held", polling=100)
    page.locator("#original-action-stop").click()
    expect(page.locator("#original-motion-run")).to_be_enabled()
    assert page.evaluate("() => libraryAudio.stops") > 0
    expect(page.locator("#original-action-stop")).to_be_disabled()
    assert not errors, errors
    context.close()
    print("PASS: Stop cancels script/frame/sound/PCM/resume/decode waits; no late playback; previous voices stop; retry works")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8015")
    root = parser.parse_args().url.rstrip("/")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            for width in (375, 1280):
                check_stock(browser, root, width)
            check_cancel_loading(browser, root)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
