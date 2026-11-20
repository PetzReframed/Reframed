"""Synthetic sprite preference inspection; no installed pet saves are opened."""

import argparse
import json

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 1000})
        errors, writes = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: writes.append(request.url)
                if request.method not in ("GET", "HEAD") else None)
        page.goto(f"{args.url}/tests/pet-save")
        expect(page.locator("#results")).to_contain_text(" passed;", timeout=120000)
        results = page.locator("#results").inner_text()
        assert "FAIL" not in results, results
        fixtures = page.evaluate("""async () => {
            const {spritePreferenceFixture} = await import('/tests/petz/pet-save.test.js');
            return [spritePreferenceFixture(), spritePreferenceFixture(true),
                spritePreferenceFixture(false, true)].map(bytes => Array.from(bytes));
        }""")
        page.goto(f"{args.url}/pets")
        storage_before = page.evaluate("() => Object.entries(localStorage)")
        kind = page.locator("#sprite-preference-kind")
        target = page.locator("#sprite-preference-target")
        result = page.locator("#sprite-preference-result")
        trace = page.locator("#sprite-preference-trace")
        raw = page.locator("#pet-sprite-descriptor-raw")
        error = page.locator("#error")
        submit = page.locator("#sprite-preference-form button")
        expect(kind).to_have_value("null")
        expect(target).to_be_disabled()
        expect(page.locator("#sprite-preference-object")).to_be_hidden()
        page.locator("#pet-association-mode").check()
        page.locator("#pet-file").set_input_files(
            {"name": "synthetic-preference.pet", "mimeType": "application/octet-stream", "buffer": bytes(fixtures[0])})
        expect(page.locator("#pet-report")).to_be_visible()
        raw_before = raw.text_content()
        assert len(json.loads(raw_before)) == 41
        expect(trace).to_have_text("")
        submit.click()
        expect(result).to_contain_text("tug comparison 51")
        for classification, score in (("empty", 51), ("pet", 42)):
            kind.select_option(classification)
            if classification == "pet":
                target.select_option("0")
            submit.click()
            expect(error).to_be_hidden()
            expect(result).to_contain_text(f"tug comparison {score}")
        expect(result).to_contain_text("Affinity type 1, modifier 0")
        expect(result).to_contain_text("missing GUID uses native defaults")
        kind.select_option("object")
        expect(page.locator("#sprite-preference-object")).to_be_visible()
        adjectives = [-1] * 37
        adjectives[8] = 100
        page.locator("#sprite-preference-adjectives").fill(json.dumps(adjectives))
        submit.click()
        projection = json.loads(trace.text_content())
        assert (projection["similarity"], projection["value"], projection["score"]) == (60, 51, 52)
        page.locator("#sprite-preference-clock").fill("60000")
        expect(trace).to_have_text("")
        submit.click()
        projection = json.loads(trace.text_content())
        assert projection["score"] == 42 and projection["comparison"]["receiver"][8]["modifier"] == 0
        assert raw.text_content() == raw_before
        for width in (390, 1280):
            page.set_viewport_size({"width": width, "height": 1000})
            assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), f"Overflow at {width}px"
            bounds = page.locator("#sprite-preference-adjectives").bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width
        page.locator("#association-form button").click()
        expect(page.locator("#association-result")).to_contain_text("Stored association -9")
        page.locator("#sprite-preference-adjectives").fill("[]")
        submit.click()
        expect(error).to_contain_text("37")
        expect(trace).to_have_text("")
        page.locator("#sprite-preference-adjectives").fill(json.dumps(adjectives))
        page.locator("#sprite-preference-clock").fill("")
        submit.click()
        expect(error).to_contain_text("assumptions")
        page.locator("#pet-file").set_input_files(
            {"name": "synthetic-active-affinity.pet", "mimeType": "application/octet-stream", "buffer": bytes(fixtures[2])})
        expect(result).to_have_text("No sprite preference projection run.")
        kind.select_option("pet")
        target.select_option("0")
        submit.click()
        expect(error).to_be_hidden()
        expect(result).to_contain_text("Affinity type -5, modifier 6; temporary pair")
        encoded = trace.text_content()
        assert encoded
        affinity = json.loads(encoded)["affinity"]
        assert affinity["found"] and affinity["temporary"] and affinity["index"] == 0
        assert raw.text_content() == raw_before
        page.set_viewport_size({"width": 390, "height": 1000})
        assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth"), "Affinity output overflow"
        page.locator("#pet-file").set_input_files(
            {"name": "synthetic-empty-row.pet", "mimeType": "application/octet-stream", "buffer": bytes(fixtures[1])})
        expect(result).to_have_text("No sprite preference projection run.")
        kind.select_option("pet")
        target.select_option("0")
        submit.click()
        expect(error).to_contain_text("divide by zero")
        page.locator("#clear").click()
        expect(page.locator("#pet-report")).to_be_hidden()
        expect(raw).to_have_text("")
        expect(trace).to_have_text("")
        expect(error).to_be_hidden()
        assert page.evaluate("() => Object.entries(localStorage)") == storage_before
        assert not errors, errors
        assert not writes, writes
        browser.close()
        print(results.splitlines()[-1])
        print("PASS: synthetic preference/affinity UI, timing, errors, reset, mobile layout and read-only behavior.")


if __name__ == "__main__":
    main()
