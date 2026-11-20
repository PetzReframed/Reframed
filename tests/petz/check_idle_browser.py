"""Opt-in native goal/trait probe regressions against local assets in isolated Edge."""

from fractions import Fraction
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = "http://127.0.0.1:8000"


def range_reference(value: int, first: int, last: int) -> int:
    def signed(word: int) -> int:
        return (word + 2**31) % 2**32 - 2**31

    def round53(number: Fraction) -> Fraction:
        return Fraction.from_float(float(number))

    lower, upper = min(first, last), max(first, last)
    ratio = round53(Fraction(value) * Fraction.from_float(0.01))
    if last <= first:
        ratio = round53(1 - ratio)
    offset = signed(int(round53(ratio * signed(upper - lower))))
    return signed(offset + lower)


def match_reference(base: int, field08: int, flag12: int) -> int | None:
    def signed(word: int) -> int:
        return (word + 2**31) % 2**32 - 2**31

    if base == -1:
        return 50
    if flag12:
        return 100 if base & 100 else 0
    numerator = signed(abs(signed(base - 100)) * 100)
    divisor = signed(field08 + 76)
    if divisor == 0 or (numerator == -2**31 and divisor == -1):
        return None
    quotient = abs(numerator) // abs(divisor)
    if (numerator < 0) != (divisor < 0):
        quotient = -quotient
    return max(0, signed(100 - quotient))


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
    page.get_by_text("Native behavior-trait value probe", exact=True).click()
    expect(page.locator("#trait-name option")).to_have_count(22)
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("0: Liveliness. Value 61; modifier 11; stamp 7200.")
    expect(page.locator("#trait-base")).to_have_value("50")
    expect(page.locator("#trait-modifier")).to_have_value("12")
    for index in range(22):
        page.locator("#trait-name").select_option(str(index))
        expect(page.locator("#trait-result")).to_have_text("No trait-value probe run.")
        page.locator("#trait-value-form button").click()
        expect(page.locator("#trait-result")).to_contain_text("Value 61; modifier 11; stamp 7200.")
    page.locator("#trait-modifier").fill("-12")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Value 39; modifier -11; stamp 7200.")
    page.locator("#trait-milliseconds").fill("17")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Value 38; modifier -12; stamp 3601.")
    expect(page.locator("#trait-result")).to_contain_text("decay steps 0.")
    page.locator("#trait-bypass").check()
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 0; tick not read")
    page.locator("#trait-bypass").uncheck()
    for field, invalid, restored in [("period","0","60"),("stamp","-1","0"),
                                     ("modifier","1.5","12"),("base","","50"),
                                     ("milliseconds","4294967296","61200")]:
        page.locator(f"#trait-{field}").fill(invalid)
        page.locator("#trait-value-form button").click()
        expect(page.locator("#error")).to_contain_text("Trait-value inputs must be integers")
        expect(page.locator("#trait-result")).to_contain_text("Trait-value probe failed.")
        page.locator(f"#trait-{field}").fill(restored)
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#trait-result")).to_contain_text("Value 61; modifier 11; stamp 7200.")
    page.locator("#trait-operation").select_option("read")
    expect(page.locator("#trait-milliseconds-next")).to_be_enabled()
    for index in range(22):
        page.locator("#trait-name").select_option(str(index))
        expect(page.locator("#trait-result")).to_have_text("No trait-value probe run.")
        page.locator("#trait-value-form button").click()
        expect(page.locator("#trait-result")).to_contain_text("Value 60.")
        expect(page.locator("#trait-result")).to_contain_text("Source modifier 11; stamp 7200.")
        expect(page.locator("#trait-result")).to_contain_text("Local modifier 10; stamp 7200.")
        expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 2.")
    expect(page.locator("#trait-modifier")).to_have_value("12")
    expect(page.locator("#trait-stamp")).to_have_value("0")
    page.locator("#trait-milliseconds").fill("17")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Value 61.")
    expect(page.locator("#trait-result")).to_contain_text("Source modifier 12; stamp 3601.")
    expect(page.locator("#trait-result")).to_contain_text("Local modifier 11; stamp 7200.")
    page.locator("#trait-milliseconds").fill("61200")
    page.locator("#trait-milliseconds-next").fill("0")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Local modifier 11; stamp 0.")
    page.locator("#trait-milliseconds-next").fill("61200")
    for modifier, calls in [("0", 0), ("1", 1)]:
        page.locator("#trait-modifier").fill(modifier)
        page.locator("#trait-value-form button").click()
        expect(page.locator("#trait-result")).to_contain_text("Value 50.")
        expect(page.locator("#trait-result")).to_contain_text(f"Clock samples consumed: {calls}.")
        expect(page.locator("#trait-result")).to_contain_text("Local tick not read")
    page.locator("#trait-modifier").fill("12")
    page.locator("#trait-bypass").check()
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Value 62.")
    expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 0.")
    page.locator("#trait-bypass").uncheck()
    page.locator("#trait-milliseconds-next").fill("-1")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_contain_text("Trait-value inputs must be integers")
    page.locator("#trait-base").fill("")
    page.locator("#trait-missing").check()
    for field in ("base", "modifier", "period", "stamp", "milliseconds", "milliseconds-next", "bypass"):
        expect(page.locator(f"#trait-{field}")).to_be_disabled()
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#trait-result")).to_contain_text("Value 50.")
    expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 0.")
    expect(page.locator("#trait-result")).to_contain_text("Explicitly absent descriptor used native DataValue(50,0).")
    page.locator("#trait-operation").select_option("update")
    expect(page.locator("#trait-missing")).to_be_disabled()
    expect(page.locator("#trait-milliseconds-next")).to_be_disabled()
    expect(page.locator("#trait-base")).to_be_enabled()
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_contain_text("Trait-value inputs must be integers")
    page.locator("#trait-base").fill("50")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#trait-result")).to_contain_text("Value 61; modifier 11; stamp 7200.")
    page.locator("#trait-operation").select_option("range")
    page.locator("#trait-missing").uncheck()
    page.locator("#trait-milliseconds-next").fill("61200")
    page.locator("#trait-range-first").fill("2")
    page.locator("#trait-range-last").fill("7")
    for index in range(22):
        page.locator("#trait-name").select_option(str(index))
        expect(page.locator("#trait-result")).to_have_text("No trait-value probe run.")
        page.locator("#trait-value-form button").click()
        expect(page.locator("#trait-result")).to_contain_text("Mapped value 5 from trait value 60 in ordered range 2 -> 7.")
        expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 2.")
    page.locator("#trait-range-first").fill("0")
    page.locator("#trait-range-last").fill("100")
    page.locator("#trait-base").fill("58")
    page.locator("#trait-modifier").fill("0")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Mapped value 57 from trait value 58")
    expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 0.")
    page.locator("#trait-range-first").fill("100")
    page.locator("#trait-range-last").fill("0")
    page.locator("#trait-base").fill("35")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Mapped value 64 from trait value 35")
    page.locator("#trait-missing").check()
    expect(page.locator("#trait-range-first")).to_be_enabled()
    expect(page.locator("#trait-range-last")).to_be_enabled()
    page.locator("#trait-range-first").fill("10")
    page.locator("#trait-range-last").fill("30")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#trait-result")).to_contain_text("Mapped value 20 from trait value 50")
    expect(page.locator("#trait-result")).to_contain_text("Clock samples consumed: 0.")
    page.locator("#trait-range-first").fill("")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_contain_text("Trait-value inputs must be integers")
    page.locator("#trait-operation").select_option("update")
    expect(page.locator("#trait-range-first")).to_be_disabled()
    expect(page.locator("#trait-range-last")).to_be_disabled()
    page.locator("#trait-base").fill("50")
    page.locator("#trait-modifier").fill("12")
    page.locator("#trait-value-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#trait-result")).to_contain_text("Value 61; modifier 11; stamp 7200.")

    values = list(range(-100, 201)) + [-2147483648, -2147483647, 2147483646, 2147483647]
    endpoints = [(0, 100), (100, 0), (-10, 30), (30, -10), (0, 30), (2, 7), (7, 2),
                 (1, 2147483647), (-2147483648, 2147483647), (2147483647, -2147483648), (7, 7)]
    cases = [[value, first, last] for first, last in endpoints for value in values]
    mapped_values = page.evaluate("""async cases => {
        const { map0To100ToRange } = await import('/petz/goal-selection.js');
        return cases.map(args => map0To100ToRange(...args));
    }""", cases)
    assert len(mapped_values) == len(cases) == 3355
    for args, actual in zip(cases, mapped_values):
        expected = range_reference(*args)
        assert actual == expected, (args, actual, expected)

    match_cases = [[base, width, flag] for base in list(range(-100, 201)) +
                   [-2147483648, -2147483647, 536870912, 2147483646, 2147483647]
                   for width in [-2147483648, -77, -76, -75, -2, 0, 24, 75, 2147483647]
                   for flag in [0, 1, 255]]
    matches = page.evaluate("""async cases => {
        const { matchBehaviorTrait } = await import('/petz/goal-selection.js');
        return cases.map(([base,field08,flag12]) => {
            try { return matchBehaviorTrait({base,field08,flag12},100,75); }
            catch (error) {
                if (!error.message.includes('signed integer division')) throw error;
                return null;
            }
        });
    }""", match_cases)
    assert len(matches) == len(match_cases) == 8262
    for args, actual in zip(match_cases, matches):
        assert actual == match_reference(*args), (args, actual, match_reference(*args))

    page.get_by_text("Native distant-barking goal probe", exact=True).click()
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Filter 74; priority 98; targets would become EmptySprite. Random samples: 1.")
    expect(page.locator("#barking-result")).to_contain_text("Token status 5. No plan dispatched.")
    page.locator("#barking-patched").check()
    expect(page.locator("#barking-result")).to_have_text("No distant-barking probe run.")
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Token status 0. Plan 53 (Metascript), parameters [100000, 0, 0].")
    expect(page.locator("#barking-result")).to_contain_text("DetachSprites(-1, 666)")
    for field, value, expected in [
        ("age", "6", "Ineligible: infant"),
        ("confidence", "75", "Ineligible: confidence"),
        ("random", "320", "Ineligible: random"),
        ("stimulus", "distantdog", "Ineligible: stimulus-name"),
        ("status", "3", "No patch request. Token status 5. No plan dispatched."),
        ("pet-field", "1", "No patch request. Token status 5. No plan dispatched."),
    ]:
        control = page.locator(f"#barking-{field}")
        previous = control.input_value()
        control.fill(value)
        page.locator("#barking-form button").click()
        expect(page.locator("#barking-result")).to_contain_text(expected)
        control.fill(previous)
    for field, invalid in [("confidence", ""), ("random", "32768"), ("age", "1.5"), ("width", "-76")]:
        control = page.locator(f"#barking-{field}")
        previous = control.input_value()
        control.fill(invalid)
        page.locator("#barking-form button").click()
        expect(page.locator("#barking-result")).to_contain_text("Distant-barking probe failed.")
        expect(page.locator("#error")).to_be_visible()
        control.fill(previous)
    page.locator("#barking-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#barking-result")).to_contain_text("Plan 53")
    expect(page.locator("#barking-gate-inputs input")).to_have_count(7)
    for control in page.locator("#barking-gate-inputs input").all():
        expect(control).to_be_disabled()
    page.locator("#barking-native-gate").check()
    for control in page.locator("#barking-gate-inputs input").all():
        expect(control).to_be_enabled()
    expect(page.locator("#barking-patched-label")).to_contain_text("downloaded-script load after the gate")
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Patch gate: loaded; slot 0; clock samples 2; stamp 0 -> 182; loader calls 1.")
    expect(page.locator("#barking-result")).to_contain_text("Plan 53")
    page.locator("#barking-clock-first").fill("3060")
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Patch gate: patch-delay; slot 0; clock samples 1; stamp 0 -> 0; loader calls 0.")
    expect(page.locator("#barking-result")).to_contain_text("Token status 5. No plan dispatched.")
    page.locator("#barking-clock-first").fill("3077")
    page.locator("#barking-patched").uncheck()
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Patch gate: load-failed; slot 0; clock samples 2; stamp 0 -> 182; loader calls 1.")
    expect(page.locator("#barking-last-patch")).to_have_value("0")
    page.locator("#barking-last-patch").fill("182")
    page.locator("#barking-clock-first").fill("6154")
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("stamp 182 -> 182; loader calls 0.")
    page.locator("#barking-clock-first").fill("6171")
    page.locator("#barking-clock-second").fill("6188")
    page.locator("#barking-patched").check()
    for position, slot in [("7", 7), ("8", 0), ("-1", 0)]:
        page.locator("#barking-match-index").fill(position)
        page.locator("#barking-form button").click()
        expect(page.locator("#barking-result")).to_contain_text(
            f"Patch gate: loaded; slot {slot}; clock samples 2; stamp 182 -> 364; loader calls 1.")
    for field, checked, reason in [("remove-request", True, "remove-download-requested"),
                                   ("blocked-flag", True, "pet-flag-3e0c"),
                                   ("controller-flag", False, "controller-flag-20")]:
        page.locator(f"#barking-{field}").set_checked(checked)
        page.locator("#barking-form button").click()
        expect(page.locator("#barking-result")).to_contain_text(
            f"Patch gate: {reason}; slot 0; clock samples 0; stamp 182 -> 182; loader calls 0.")
        page.locator(f"#barking-{field}").set_checked(not checked)
    page.locator("#barking-clock-first").fill("-1")
    page.locator("#barking-form button").click()
    expect(page.locator("#barking-result")).to_contain_text("Distant-barking probe failed.")
    expect(page.locator("#error")).to_be_visible()
    page.locator("#barking-native-gate").uncheck()
    for control in page.locator("#barking-gate-inputs input").all():
        expect(control).to_be_disabled()
    expect(page.locator("#barking-patched-label")).to_contain_text("external script-patch result")
    page.locator("#barking-form button").click()
    expect(page.locator("#error")).to_be_hidden()
    expect(page.locator("#barking-result")).to_contain_text("Plan 53")
    page.locator("#barking-native-gate").check()
    page.locator("#barking-clock-first").fill("6171")
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Barking controls overflow mobile width"
    expect(page.locator("#barking-form button")).to_be_visible()
    page.set_viewport_size({"width": 1280, "height": 1000})

    expect(page.locator("#stop")).to_be_disabled()
    expect(page.locator("#frame-status")).to_have_text("No preview loaded.")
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
    print("PASS: 22 trait labels, 3355 range checks, 8262 copied-trait matches, distant-barking filter/dispatch and Back Yard patch timing/failure state, input recovery; idle mappings, CatMoment, storage, mobile and native sniff playback")
