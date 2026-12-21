"""Wipe a serving off the Kitchen floor in the rebuilt house with the clock paused."""

from tests.shared import browser_launch_guard  # noqa: F401
from playwright.sync_api import expect


def check_stains(page):
    closet = page.locator("#kitchen-closet")
    scene = page.locator('.scene[data-room="Kitchen"]')
    expect(closet).to_have_attribute("data-open", "false")
    # Send a serving through the same release as a throw. The three guaranteed collision updates
    # avoid a chance miss. The seated baby is clear of the point on the floor.
    assert page.evaluate("""() => {
      const fling = new CustomEvent("babyz-food-fling", {cancelable: true, detail: {
        food: "banana-food-jar", flavor: 0, point: [405, 520], aimed: true
      }});
      document.dispatchEvent(fling);
      return fling.defaultPrevented;
    }""")
    page.clock.run_for(90)
    stain = scene.locator('#kitchen-stains image[data-food-stain="405,520"]')
    expect(stain).to_be_visible()
    assert stain.get_attribute("href")

    def center(key, index=0):
        return closet.evaluate("""(svg, [key, index]) => {
          const [l, t, r, b] = svg.dataset[key].split(";")[index].split(",").map(Number);
          const p = new DOMPoint((l + r) / 2, (t + b) / 2).matrixTransform(svg.getScreenCTM());
          return [p.x, p.y];
        }""", [key, index])

    # The hand holds (300,300). In the held and scrubbing frames the stain lies well inside
    # the Sponge's five-pixel inset when the pointer is 18 pixels to the right of the mark.
    target = closet.evaluate("""svg => {
      const p = new DOMPoint(423, 520).matrixTransform(svg.getScreenCTM());
      return [p.x, p.y];
    }""")
    page.mouse.click(*center("opening"))
    expect(closet).to_have_attribute("data-open", "true")
    slot = int(closet.locator('[data-takes="sponge"]').get_attribute("data-slot"))
    page.mouse.move(*center("slots", slot))
    page.mouse.down()
    sponge = scene.locator('[data-toy-kind="sponge"][aria-pressed="true"]')
    expect(sponge).to_have_count(1)
    page.mouse.move(*target)
    # Hold through GrabbedA and into Scrubbing, first missing the 25 percent draw, then hitting.
    original = page.evaluate_handle("() => ({random: Math.random})")
    try:
        page.evaluate("() => { Math.random = () => 200 / 32768; }")
        page.clock.run_for(730)
        expect(stain).to_be_visible()
        expect(sponge.locator('[data-toy-frame="Scrubbing"]:not([display="none"])')).to_be_visible()
        page.evaluate("() => { Math.random = () => 0; }")
        page.clock.run_for(90)
        expect(stain).to_have_count(0)
    finally:
        page.evaluate("saved => { Math.random = saved.random; }", original)
        original.dispose()
    x, y = center("drop")
    page.mouse.move(x, y)
    page.clock.run_for(90)
    page.mouse.move(x + 1, y)
    page.mouse.up()
    expect(sponge).to_have_count(0)
    page.mouse.click(*center("closing"))
    expect(closet).to_have_attribute("data-open", "false")
