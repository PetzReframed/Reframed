"""Opt-in head geometry and texture checks using isolated Edge and local assets."""

import re

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context()
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:8000/tests/renderer")
    expect(page.locator("#results")).to_contain_text(re.compile(r"\d+ passed; \d+ failed"), timeout=120000)
    assert page.locator("body").get_attribute("data-test-status") == "passed"
    assert errors == [], errors
    print(page.locator("#results").inner_text().splitlines()[-1])

    page.goto("http://127.0.0.1:8000/textures")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 25/100, edge angle 8. Right: adjusted closure 20/100, edge angle -8.")
    page.locator("#eyelid-left-slant").fill("-17")
    page.locator("#eyelid-right-slant").fill("23")
    expect(page.locator("#eyelid-status")).to_have_text("No eyelid pose calculated.")
    page.locator("#eyelid-expression").select_option("closed")
    page.locator("#eyelid-preset").click()
    expect(page.locator("#eyelid-left-slant")).to_have_value("-17")
    expect(page.locator("#eyelid-right-slant")).to_have_value("23")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 100/100, edge angle 0. Right: adjusted closure 100/100, edge angle 0.")
    page.locator("#eyelid-expression").select_option("wide")
    page.locator("#eyelid-preset").click()
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text("Left: open; no lid pass. Right: open; no lid pass.")
    page.get_by_text("Explicit eye and head rotations", exact=True).click()
    page.locator("#eyelid-head-rotation").fill("0,,0")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("exactly three comma-separated integers")
    expect(page.locator("#eyelid-status")).to_have_text("No eyelid pose calculated.")
    page.locator("#eyelid-head-rotation").fill("129, 0, 0")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("optional head angles")
    page.locator("#eyelid-head-rotation").fill("32, 0, 0")
    page.locator("#eyelid-expression").select_option("normal")
    page.locator("#eyelid-preset").click()
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-status")).to_have_text(
        "Left: adjusted closure 25/100, edge angle 9. Right: adjusted closure 20/100, edge angle -7.")
    expect(page.locator("#eyelid-error")).to_be_hidden()
    page.locator("#eyelid-left-closure").fill("101")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_contain_text("integer closure values")
    page.locator("#eyelid-left-closure").fill("20")
    page.locator("#eyelid-calculate").click()
    expect(page.locator("#eyelid-error")).to_be_hidden()
    print("PASS: eyelid presets, slant preservation, exact pose output, input errors and recovery")
    swatch = page.locator("#textures figure button").first
    expect(swatch).to_be_enabled(timeout=20000)
    swatch.click()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#orientation-status")).to_contain_text("Raw rotations only")
    neutral = page.locator("#placement-canvas").screenshot()
    page.get_by_text("Explicit head-rotation experiment", exact=True).click()
    page.locator("#orientation-head").check()
    for axis, value in (("yaw", "64"), ("pitch", "16"), ("roll", "-8")):
        page.locator(f"#orientation-head-{axis}").fill(value)
    expect(page.locator("#orientation-frame")).to_be_disabled()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#orientation-status")).to_contain_text("Explicit head rotation (64, 16, -8)")
    assert page.locator("#placement-canvas").screenshot() != neutral, "Head rotation did not affect swatch"
    page.locator("#orientation-head-yaw").fill("129")
    page.locator("#orientation-load").click()
    expect(page.locator("#error")).to_contain_text("Head rotation angles must be integers")
    expect(page.locator("#orientation-frame")).to_be_disabled()
    page.locator("#orientation-head").uncheck()
    page.locator("#orientation-load").click()
    expect(page.locator("#orientation-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#error")).to_be_hidden()
    assert page.locator("#placement-canvas").screenshot() == neutral, "Opt-out did not restore the neutral swatch"

    inventory = page.evaluate("""async () => {
      const {prepareBodyModel} = await import('/texture-body.js');
      const {rotateHeadPoint} = await import('/texture-orientation.js');
      const get = async url => {
        const response = await fetch(url);
        if (!response.ok) throw Error(`Head inventory request failed: ${response.status} ${url}`);
        return response.json();
      };
      const catalog = await get('/api/catalog');
      for (const breed of catalog.breeds) {
        const base = await get(`/api/texture-model/${breed.id}?animation=1`);
        const before = JSON.stringify(base);
        if (base.headRotation.pivot !== (breed.species === 'cat' ? 36 : 54)) throw Error('Wrong native neck pivot');
        for (const attachments of [false, true]) {
          const options = {attachments, projections: true, moves: true, head: true,
            extensions: true, legs: true, ears: true, feet: true};
          const plain = prepareBodyModel(base, options);
          const rotations = base.frames.map((_, frame) => [frame % 2 ? -32 : 32, 16, -8]);
          const turned = prepareBodyModel(base, {...options, headRotations: rotations});
          const neutral = prepareBodyModel(base, {...options, headRotations: base.frames.map(() => [0,0,0])});
          if (JSON.stringify(neutral.frames) !== JSON.stringify(plain.frames)) throw Error('Neutral geometry changed');
          const members = new Set(turned.headRotationBalls);
          for (let frame = 0; frame < plain.frames.length; frame++) {
            for (let ball = 0; ball < plain.balls.length; ball++) {
              const expected = members.has(ball)
                ? rotateHeadPoint(plain.frames[frame][ball], rotations[frame], plain.frames[frame][base.headRotation.pivot])
                    .map(value => (value << 16) >> 16)
                : plain.frames[frame][ball];
              if (JSON.stringify(turned.frames[frame][ball]) !== JSON.stringify(expected)) {
                throw Error(`Wrong head geometry: ${breed.id} frame ${frame} ball ${ball}`);
              }
            }
          }
          const scaled = prepareBodyModel(base, {...options, sizes: true, scales: true, headRotations: rotations});
          if (JSON.stringify(scaled.frameRotations) !== JSON.stringify(plain.frameRotations)) throw Error('Raw rotations changed');
          const unturnedSized = prepareBodyModel(base, {...options, sizes: true, scales: true});
          if (JSON.stringify(scaled.frameRadii) !== JSON.stringify(unturnedSized.frameRadii)) throw Error('Head rotation changed sizes');
          for (let frame = 0; frame < turned.frames.length; frame++) {
            for (let ball = 0; ball < turned.balls.length; ball++) {
              const expected = ball >= base.baseBallCount && turned.balls[ball].addGroup !== 0
                ? [0x5000, 0x5000, 0x5000]
                : turned.frames[frame][ball].map(value => ((Math.imul(value, scaled.scaleStats.points) >> 8) << 16) >> 16);
              if (JSON.stringify(scaled.frames[frame][ball]) !== JSON.stringify(expected)) throw Error('Head rotation applied after scale');
            }
          }
        }
        if (JSON.stringify(base) !== before) throw Error('Head inventory mutated original metadata');
      }
      return catalog.breeds.length;
    }""")
    print(f"PASS: all {inventory} breeds, exact per-frame head membership, attachments, projections and neutral geometry")

    page.get_by_text("Explicit body head rotation", exact=True).click()
    for option in ("attachments", "projections", "moves", "head", "extensions", "legs", "ears", "feet", "sizes"):
        page.locator(f"#body-{option}").check()
    page.locator("#body-scale").select_option("breed")
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    body_neutral = page.locator("#body-canvas").screenshot()
    page.locator("#body-head-rotation").check()
    page.locator("#body-head-yaw").fill("32")
    page.locator("#body-head-pitch").fill("16")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-status")).to_contain_text("around neck 36", timeout=20000)
    expect(page.locator("#error")).to_be_hidden()
    assert page.locator("#body-canvas").screenshot() != body_neutral, "Head geometry did not visibly change"
    page.locator("#body-head-yaw").fill("129")
    page.locator("#body-load").click()
    expect(page.locator("#error")).to_contain_text("Body head rotation angles must be integers")
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-head-rotation").uncheck()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    assert page.locator("#body-canvas").screenshot() == body_neutral, "Body head opt-out changed default geometry"
    pending = []
    def hold_body(route):
        pending.append(route)

    context.route("**/api/texture-model/**", hold_body)
    with page.expect_request("**/api/texture-model/**"):
        page.locator("#body-load").click()
    page.locator("#body-head-rotation").check()
    page.locator("#body-head-yaw").fill("16")
    for route in pending:
        route.continue_()
    context.unroute("**/api/texture-model/**", hold_body)
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#body-status")).to_contain_text("Head rotation:")
    expect(page.locator("#error")).to_be_hidden()
    page.locator("#body-head-aim").check()
    expect(page.locator("#body-frame")).to_be_disabled()
    page.locator("#body-load").click()
    expect(page.locator("#body-frame")).to_be_enabled(timeout=20000)
    expect(page.locator("#body-status")).to_contain_text("Head angles: 3, 3, 0.")
    page.locator("#body-frame").evaluate("""input => {
      input.value = '1';
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }""")
    expect(page.locator("#body-status")).to_contain_text("Head angles: 9, 9, 0.")
    page.locator("#body-frame").evaluate("""input => {
      input.value = '0';
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }""")
    expect(page.locator("#body-status")).to_contain_text("Head angles: 3, 3, 0.")
    assert page.evaluate("localStorage.length") == 0, "Texture experiment accessed a pet save"
    page.set_viewport_size({"width": 390, "height": 844})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Mobile controls overflow"
    assert errors == [], errors
    browser.close()
    print("PASS: real head swatch/body, native aim and scrub, cancellation, bounds, opt-out, storage and mobile")
