"""Opt-in native idle-probe regressions against local assets in isolated Edge."""

from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = "http://127.0.0.1:8000"


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(viewport={"width": 1280, "height": 1000})
    context.add_init_script("""
        localStorage.setItem('petz-online.prototype.v1', 'prototype sentinel');
        localStorage.setItem('petz-online.original-copy.v1', 'original sentinel');
    """)
    page = context.new_page()
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request))
    page.goto(f"{ROOT}/scripts")
    expect(page.locator("#idle-inputs")).to_be_enabled(timeout=20000)
    page.get_by_text("Native idle-goal probe", exact=True).click()
    breeds = context.request.get(f"{ROOT}/api/catalog").json()["breeds"]
    species_breeds = {
        species: next(breed["id"] for breed in breeds if breed["species"] == species)
        for species in ("cat", "dog")
    }

    def select_species(species):
        page.locator("#breed").select_option(species_breeds[species])
        expect(page.locator("#idle-inputs")).to_be_enabled(timeout=20000)
        expect(page.locator("#idle-load-action")).to_be_disabled()

    def inspect(text):
        page.locator("#idle-goal-form button").click()
        expect(page.locator("#idle-result")).to_contain_text(text)

    select_species("dog")
    page.locator("#idle-age").fill("5")
    inspect("Ineligible: newborn")
    expect(page.locator("#idle-load-action")).to_be_disabled()
    page.locator("#idle-age").fill("6")
    page.locator("#idle-context").fill("2")
    inspect("Ineligible: search-context")
    page.locator("#idle-context").fill("3")
    for target in ("primary", "secondary"):
        page.locator(f"#idle-{target}").check()
        inspect(f"Ineligible: {target}-target")
        page.locator(f"#idle-{target}").uncheck()

    for species, mapped in (("dog", (260, 1542, 1235)), ("cat", (816, 1565, 1148))):
        select_species(species)
        for (shell, parameter, unified), action in zip(((1, 0, 389), (1, -1, 390), (0, 0, 601)), mapped):
            page.locator("#idle-shell").fill(str(shell))
            page.locator("#idle-parameter").fill(str(parameter))
            inspect(f"Unified action {unified} maps to {species.upper()} SCP action {action}")
            expect(page.locator("#idle-result")).to_contain_text(
                f"Random samples consumed: {1 if species == 'cat' else 0}"
            )
            page.locator("#idle-load-action").click()
            expect(page.locator("#action-title")).to_contain_text(f"Action {action}:", timeout=20000)
            expect(page.locator("#source")).to_have_value(f"species:{species.upper()}")
            expect(page.locator("#script")).to_have_value("0")
            expect(page.locator("#stop")).to_be_disabled()
            expect(page.locator("#error")).to_be_hidden()

    page.locator("#idle-random").fill("196")
    inspect("Plan 12 (CatMoment)")
    expect(page.locator("#idle-load-action")).to_be_disabled()
    page.locator("#idle-random").fill("200")
    inspect("Plan 53 (Metascript)")
    page.locator("#idle-age").fill("")
    expect(page.locator("#idle-result")).to_have_text("No idle probe run.")
    page.locator("#idle-goal-form button").click()
    expect(page.locator("#idle-load-action")).to_be_disabled()
    page.locator("#idle-age").fill("6")

    select_species("dog")
    page.locator("#idle-shell").fill("1")
    page.locator("#idle-parameter").fill("0")
    inspect("SCP action 260")

    def fail_mapped_action(route):
        query = parse_qs(urlsplit(route.request.url).query)
        if query.get("action") == ["260"]:
            route.fulfill(status=503, json={"error": "Injected idle action failure"})
        else:
            route.continue_()

    context.route("**/api/scripts/**", fail_mapped_action)
    page.locator("#idle-load-action").click()
    expect(page.locator("#error")).to_contain_text("Injected idle action failure", timeout=20000)
    expect(page.locator("#run-trace")).to_be_disabled()
    expect(page.locator("#stop")).to_be_disabled()
    context.unroute("**/api/scripts/**", fail_mapped_action)
    page.locator("#idle-load-action").click()
    expect(page.locator("#action-title")).to_contain_text("Action 260:", timeout=20000)
    expect(page.locator("#error")).to_be_hidden()

    assert not any(request.method != "GET" for request in requests), "Idle inspection started a write or frame request"
    assert not any("/api/sounds/" in request.url for request in requests), "Idle inspection requested audio"
    assert page.evaluate("localStorage.getItem('petz-online.prototype.v1')") == "prototype sentinel"
    assert page.evaluate("localStorage.getItem('petz-online.original-copy.v1')") == "original sentinel"
    page.locator("#run-trace").click()
    expect(page.locator("#error")).to_contain_text("Unsupported lookAtRandomPt0", timeout=20000)
    expect(page.locator("#frame-status")).to_have_text("No preview loaded.")
    expect(page.locator("#stop")).to_be_disabled()
    page.locator("#action").select_option("133")
    expect(page.locator("#run-trace")).to_be_enabled(timeout=20000)
    page.locator("#run-trace").click()
    expect(page.locator("#preview-status")).to_contain_text("Control-flow trace complete: 15 frames", timeout=20000)
    expect(page.locator("#error")).to_be_hidden()
    frame_requests = [request for request in requests if "/api/frames/" in request.url]
    assert frame_requests[-1].post_data_json["frameIds"] == list(range(2980, 2995))
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Idle controls overflow mobile width"
    assert errors == [], errors
    browser.close()
    print("PASS: idle eligibility, six mappings, CatMoment, invalidation, failure recovery, storage, mobile, unsupported-command rejection and native sniff playback")
