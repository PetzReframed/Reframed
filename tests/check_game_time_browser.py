"""Opt-in deterministic Edge checks for game time, accessible carry and containment."""

import argparse
import math

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="http://127.0.0.1:8000")
ROOT = parser.parse_args().url.rstrip("/")
KEY = "petz-online.prototype.v1"


def advance(page, frames, milliseconds=20):
    page.evaluate("""({frames, milliseconds}) => {
      for (let i = 0; i < frames; i++) gameTimeTest.step(milliseconds);
    }""", {"frames": frames, "milliseconds": milliseconds})


def saved(page):
    return page.evaluate("""key => {
      window.dispatchEvent(new Event('pagehide'));
      return JSON.parse(localStorage.getItem(key));
    }""", KEY)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    for width in (320, 375, 1280):
        context = browser.new_context(viewport={"width": width, "height": 1000}, has_touch=True)
        context.add_init_script("""
          localStorage.removeItem('petz-online.prototype.v1');
          globalThis.gameTimeTest = {time: 0, callbacks: [], hidden: false,
            step(delta) {
              this.time += delta;
              const callbacks = this.callbacks.splice(0);
              for (const callback of callbacks) callback(this.time);
            }
          };
          window.requestAnimationFrame = callback => {
            gameTimeTest.callbacks.push(callback);
            return gameTimeTest.callbacks.length;
          };
          Object.defineProperty(document, 'hidden', {get: () => gameTimeTest.hidden});
        """)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        for speed in (1, 2, 3):
            page.goto(ROOT)
            expect(page.locator("#game-pause")).to_be_enabled(timeout=20000)
            expect(page.locator("#game-time-status")).to_have_text("Running at 1x")
            page.locator(f"#game-speed-{speed}").click()
            expect(page.locator(f"#game-speed-{speed}")).to_have_attribute("aria-pressed", "true")
            advance(page, 1, 0)
            before = saved(page)
            canvas = page.locator("#world")
            box = canvas.bounding_box()
            assert box
            canvas.click(position={"x": box["width"] * 900 / 1024, "y": box["height"] * 675 / 768})
            advance(page, 50)
            after = saved(page)
            distance = math.hypot(after["x"] - before["x"], after["y"] - before["y"])
            assert math.isclose(distance, 125 * speed, abs_tol=1e-8), (width, speed, distance, before, after)
            assert math.isclose(before["fullness"] - after["fullness"], .035 * speed, abs_tol=1e-10)
            assert math.isclose(before["energy"] - after["energy"], .08 * speed, abs_tol=1e-10)
            expect(page.locator("#game-time-status")).to_have_text(f"Running at {speed}x")

            page.locator("#game-pause").click()
            expect(page.locator("#game-pause")).to_have_text("Resume")
            expect(page.locator("#game-pause")).to_have_attribute("aria-pressed", "true")
            expect(page.locator("#feed")).to_be_disabled()
            expect(page.locator("#scene")).to_be_disabled()
            expect(page.locator("#carry")).to_be_disabled()
            expect(page.locator("#angle")).to_be_enabled()
            snapshot = canvas.evaluate("canvas => canvas.toDataURL()")
            page.evaluate("""() => {
              document.getElementById('feed').dispatchEvent(new Event('click'));
              document.getElementById('adopt-form').dispatchEvent(new Event('submit', {cancelable: true}));
              const canvas = document.getElementById('world');
              canvas.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowLeft'}));
              canvas.dispatchEvent(new PointerEvent('pointerdown', {button: 0, clientX: 10, clientY: 10}));
              document.getElementById('carry').dispatchEvent(new Event('click'));
              document.querySelector('[data-carry-move]').dispatchEvent(new Event('click'));
            }""")
            advance(page, 20, 1000)
            assert saved(page) == after, "Paused gameplay input or needs changed the saved state"
            assert canvas.evaluate("canvas => canvas.toDataURL()") == snapshot, "Paused animation changed"
            page.locator("details.lab summary").click()
            page.locator("#angle").press("ArrowRight")
            assert page.locator("#angle").input_value() != "-30"
            advance(page, 1)
            assert canvas.evaluate("canvas => canvas.toDataURL()") != snapshot, "Paused viewing controls did not redraw"
            assert saved(page) == after
            page.locator("#game-speed-3").click()
            expect(page.locator("#game-time-status")).to_have_text("Paused (3x selected)")
            page.evaluate("""() => {
              gameTimeTest.hidden = true;
              document.dispatchEvent(new Event('visibilitychange'));
              gameTimeTest.step(90000);
              gameTimeTest.hidden = false;
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            advance(page, 1)
            assert saved(page) == after, "Visibility change resumed a manually paused game"
            page.locator("#game-pause").click()
            advance(page, 1, 90000)
            assert saved(page) == after, "Resume consumed paused wall time"
            advance(page, 1)
            resumed = saved(page)
            assert math.isclose(after["fullness"] - resumed["fullness"], .035 * .06, abs_tol=1e-10)
            assert page.evaluate("""() => {
              const room = document.querySelector('.playroom').getBoundingClientRect();
              return [...document.querySelectorAll('.time-controls button, #game-time-status, #carry-controls button')].every(control => {
                const rect = control.getBoundingClientRect();
                return rect.left >= room.left && rect.right <= room.right;
              }) && document.documentElement.scrollWidth <= innerWidth;
            }"""), f"Time controls escaped the playroom at {width}px"
        physics = []
        for speed in (1, 2, 3):
            page.goto(ROOT)
            expect(page.locator("#game-pause")).to_be_enabled(timeout=20000)
            page.locator(f"#game-speed-{speed}").click()
            advance(page, 1, 0)
            page.locator("#play").click()
            advance(page, 30 // speed)
            bouncing = (saved(page), page.locator("#world").evaluate("canvas => canvas.toDataURL()"))
            advance(page, 60 // speed)
            expect(page.locator("#message")).to_contain_text("caught the ball")
            physics.append((bouncing, saved(page), page.locator("#world").evaluate("canvas => canvas.toDataURL()")))
        assert physics[0] == physics[1] == physics[2], "Speed changed simulation results at equal simulated times"

        carry_physics = []
        for speed in (1, 2, 3):
            page.goto(ROOT)
            expect(page.locator("#carry")).to_be_enabled(timeout=20000)
            page.locator(f"#game-speed-{speed}").click()
            advance(page, 1, 0)
            before = saved(page)
            canvas = page.locator("#world")
            carry = page.locator("#carry")
            canvas.press("ArrowRight")
            carry.focus()
            carry.press("Space")
            expect(carry).to_have_text("Put down")
            expect(carry).to_have_attribute("aria-pressed", "true")
            carry.press("ArrowRight")
            carry.press("ArrowUp")
            page.get_by_role("button", name="Carry down", exact=True).tap()
            page.get_by_role("button", name="Carry right", exact=True).tap()
            expect(carry).to_have_attribute("aria-pressed", "true")
            carry.press("Control+ArrowRight")
            carry.dispatch_event("keydown", {"key": "ArrowRight", "repeat": True})
            page.locator("#name").fill("Keyboard widget")
            page.locator("#name").press("ArrowLeft")
            expect(page.locator("#name")).to_have_value("Keyboard widget")
            page.locator("details.lab summary").click()
            page.locator("#angle").press("ArrowRight")
            assert page.locator("#angle").input_value() != "-30"
            page.locator("#angle").evaluate("input => { input.value = '-30'; }")
            canvas.scroll_into_view_if_needed()
            box = canvas.bounding_box()
            assert box
            page.mouse.move(box["x"] + 10, box["y"] + 10)
            canvas.tap(position={"x": 10, "y": 10})
            expect(carry).to_have_attribute("aria-pressed", "true")
            advance(page, 30 // speed)
            carry.press("Enter")
            placed = saved(page)
            assert placed["x"] == before["x"] + 130 and placed["y"] == before["y"], placed
            assert math.isclose(placed["energy"] - before["energy"], .025 * .6, abs_tol=1e-10)
            advance(page, 30 // speed)
            after = saved(page)
            assert (after["x"], after["y"]) == (placed["x"], placed["y"]), "Carry queued a walk"
            carry_physics.append((placed, after, canvas.evaluate("canvas => canvas.toDataURL()")))
        assert carry_physics[0] == carry_physics[1] == carry_physics[2], "Equal-time carry physics differed"

        carry.tap()
        page.get_by_role("button", name="Carry up", exact=True).tap()
        carry.tap()
        expect(carry).to_have_text("Pick up")
        expect(page.get_by_role("button", name="Carry up", exact=True)).to_be_disabled()
        placed = saved(page)
        assert placed["y"] == after["y"] - 45
        carry.press("Enter")
        canvas.press("ArrowLeft")
        canvas.press("Escape")
        expect(carry).to_be_focused()
        expect(carry).to_have_attribute("aria-pressed", "false")
        assert saved(page)["x"] == placed["x"] - 65

        carry.tap()
        page.locator("#game-pause").tap()
        expect(carry).to_have_attribute("aria-pressed", "false")
        paused = saved(page)
        carry.dispatch_event("click")
        page.get_by_role("button", name="Carry right", exact=True).dispatch_event("click")
        advance(page, 10, 9000)
        assert saved(page) == paused
        page.locator("#game-pause").tap()
        advance(page, 1, 90000)
        assert saved(page) == paused, "Carry pause accumulated wall time"

        carry.tap()
        page.locator("#name").fill("Replacement")
        page.locator("#adopt").click()
        expect(page.locator("#replacement-dialog")).to_be_visible()
        expect(carry).to_have_attribute("aria-pressed", "false")
        pending = saved(page)
        # pagehide dismisses the confirmation, so reopen before checking modal input gating.
        expect(page.locator("#replacement-dialog")).not_to_be_visible()
        page.locator("#adopt").click()
        expect(page.locator("#replacement-dialog")).to_be_visible()
        carry.dispatch_event("click")
        canvas.dispatch_event("keydown", {"key": "ArrowRight"})
        page.get_by_role("button", name="Carry right", exact=True).dispatch_event("click")
        advance(page, 10, 9000)
        expect(carry).to_have_attribute("aria-pressed", "false")
        page.locator("#replacement-cancel").click()
        advance(page, 1, 90000)
        assert saved(page) == pending, "Confirmation changed pet state or accumulated wall time"
        dog_breed = page.locator("#breed option").evaluate_all(
            "options => options.find(option => option.textContent.toLowerCase().includes('dog')).value")
        page.locator("#breed").select_option(dog_breed)
        carry.tap()
        page.locator("#adopt").click()
        page.locator("#replacement-confirm").click()
        expect(page.locator("#pet-name")).to_have_text("Replacement")
        expect(carry).to_be_enabled()
        expect(carry).to_have_attribute("aria-pressed", "false")
        expect(page.get_by_role("button", name="Carry right", exact=True)).to_be_disabled()
        carry.tap()
        page.get_by_role("button", name="Carry right", exact=True).tap()
        carry.tap()
        replacement = saved(page)
        assert replacement["x"] == 577 and replacement["breedId"] == dog_breed, "Replacement inherited stale carry state"

        for cancellation in ("blur", "visibilitychange", "pagehide"):
            carry.tap()
            expect(carry).to_have_attribute("aria-pressed", "true")
            page.evaluate("""type => {
              if (type === 'visibilitychange') {
                gameTimeTest.hidden = true;
                document.dispatchEvent(new Event(type));
              } else window.dispatchEvent(new Event(type));
            }""", cancellation)
            expect(carry).to_have_attribute("aria-pressed", "false")
            if cancellation == "visibilitychange":
                carry.dispatch_event("click")
                expect(carry).to_have_attribute("aria-pressed", "false")
                page.evaluate("""() => {
                  gameTimeTest.hidden = false;
                  document.dispatchEvent(new Event('visibilitychange'));
                }""")
            advance(page, 1, 0)

        canvas = page.locator("#world")
        canvas.scroll_into_view_if_needed()
        box = canvas.bounding_box()
        pet = saved(page)
        assert box
        page.mouse.move(box["x"] + box["width"] * pet["x"] / 1024,
                        box["y"] + box["height"] * (pet["y"] - 30) / 768)
        page.mouse.down(button="right")
        expect(page.locator("#message")).to_contain_text("Gently carrying")
        expect(carry).to_have_attribute("aria-pressed", "true")
        pointer = canvas.evaluate("""canvas => {
          for (let id = 0; id < 100; id++) if (canvas.hasPointerCapture(id)) return id;
        }""")
        assert pointer is not None
        page.mouse.move(box["x"] + box["width"] * 700 / 1024,
                        box["y"] + box["height"] * 600 / 768)
        page.mouse.up(button="right")
        expect(carry).to_have_attribute("aria-pressed", "false")
        assert math.isclose(saved(page)["x"], 700, abs_tol=5), "Right-drag no longer positions the pet"
        advance(page, 1, 0)
        pet = saved(page)
        page.mouse.move(box["x"] + box["width"] * pet["x"] / 1024,
                        box["y"] + box["height"] * (pet["y"] - 30) / 768)
        page.mouse.down(button="right")
        expect(carry).to_have_attribute("aria-pressed", "true")
        canvas.dispatch_event("pointercancel", {"pointerId": pointer})
        expect(carry).to_have_attribute("aria-pressed", "false")
        assert not canvas.evaluate("(canvas, id) => canvas.hasPointerCapture(id)", pointer)
        page.mouse.up(button="right")
        page.mouse.down(button="right")
        expect(carry).to_have_attribute("aria-pressed", "true")
        page.locator("#game-pause").press("Enter")
        expect(page.locator("#game-pause")).to_have_text("Resume")
        assert not canvas.evaluate("canvas => canvas.hasPointerCapture(1)")
        carried = saved(page)
        page.mouse.move(box["x"] + 20, box["y"] + 20)
        page.mouse.up(button="right")
        advance(page, 10)
        assert saved(page) == carried, "Carried pet moved while paused"
        page.locator("#game-pause").click()
        advance(page, 1)
        before_hidden = saved(page)
        page.evaluate("""() => {
          gameTimeTest.hidden = true;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        advance(page, 10, 10000)
        assert saved(page) == before_hidden
        page.evaluate("""() => {
          gameTimeTest.hidden = false;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        advance(page, 1, 90000)
        assert saved(page) == before_hidden
        expect(page.locator("#game-time-status")).to_have_text("Running at 3x")
        assert not errors, errors
        context.close()
    browser.close()
print("PASS: 320/375/1280px containment; keyboard/touch and right-mouse carry; cancellation/replacement/modal/pause gating; 1x/2x/3x equal-time carry/ball physics; needs, viewing controls, visibility and no resume backlog.")
